require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const path = require("path");
const Booking = require("./models/Booking");
const Court = require("./models/Court");
const CourtDayLock = require("./models/CourtDayLock");
const TournamentEvent = require("./models/TournamentEvent");
const TournamentEntry = require("./models/TournamentEntry");
const TournamentMatch = require("./models/TournamentMatch");
const { buildBracketMatches, synchronizeBracket } = require("./utils/tournamentBracket");
const { getEntryDivision, getEntryCategoryKey, groupEntriesByCategory, canGenerateBrackets } = require("./utils/tournamentEntries");
const Community = require("./models/Community");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const courtRoutes = require("./routes/courtRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const adminRoutes = require("./routes/adminRoutes");
const eventRoutes = require("./routes/eventRoutes");
const communityRoutes = require("./routes/communityRoutes");
const subscriptionRoutes = require("./routes/subscriptionRoutes");
const coachingRoutes = require("./routes/coachingRoutes");
const SubscriptionPlan = require("./models/SubscriptionPlan");
const Subscription = require("./models/Subscription");
const { getPaymentMode } = require("./utils/paymentMode");
const { handleRazorpayWebhook } = require("./utils/razorpayWebhook");

const app = express();
console.log(`Payment mode: ${getPaymentMode()}`);

const prepareBookingIndexes = async () => {
    await Promise.all([
        SubscriptionPlan.updateOne(
            { planType: "student" },
            { $setOnInsert: {
                name: "Student Membership",
                price: 2000,
                durationDays: 30,
                totalHours: 10,
                benefits: ["Student-exclusive benefits", "Membership booking access", "Booking history", "Membership validity tracking"],
                isActive: true
            } },
            { upsert: true }
        ),
        SubscriptionPlan.updateOne(
            { planType: "adult" },
            { $setOnInsert: {
                name: "Adult Membership",
                price: 8000,
                durationDays: 30,
                totalHours: 10,
                benefits: ["Priority booking", "Membership booking access", "Booking history", "Membership validity tracking", "Exclusive member benefits"],
                isActive: true
            } },
            { upsert: true }
        )
    ]);
    await Promise.all([
        Booking.init(),
        CourtDayLock.init(),
        TournamentEvent.init(),
        TournamentEntry.init(),
        TournamentMatch.init(),
        Community.init(),
        SubscriptionPlan.init(),
        Subscription.init()
    ]);
    const matchIndexes = await TournamentMatch.collection.indexes();
    const legacyMatchIndex = matchIndexes.find(index =>
        index.unique &&
        index.key.event === 1 &&
        index.key.roundNumber === 1 &&
        index.key.matchNumber === 1 &&
        !Object.prototype.hasOwnProperty.call(index.key, "division")
    );
    if (legacyMatchIndex) {
        await TournamentMatch.collection.dropIndex(legacyMatchIndex.name);
        console.log("Updated the tournament match index for separate divisions.");
    }

    const legacyCategories = [
        { key: "legacy-solo", name: "Solo", genderDivision: "open", format: "solo" },
        { key: "legacy-duo", name: "Duo", genderDivision: "open", format: "duo" }
    ];
    const legacyEventIds = new Set((await TournamentEvent.collection.find(
        { categories: { $exists: false } },
        { projection: { _id: 1 } }
    ).toArray()).map(event => String(event._id)));
    const events = await TournamentEvent.find();
    for (const event of events) {
        let changed = false;
        if (!event.categories?.length && legacyEventIds.has(String(event._id))) {
            event.categories = legacyCategories;
            changed = true;
        }
        const entries = await TournamentEntry.find({ event: event._id });
        for (const entry of entries) {
            if (event.categories.some(category => category.key === entry.categoryKey)) continue;
            const format = getEntryDivision(entry);
            let category = event.categories.find(item => item.format === format && item.genderDivision === "open");
            if (!category) {
                category = legacyCategories.find(item => item.format === format);
                if (!event.categories.some(item => item.key === category.key)) {
                    event.categories.push(category);
                    changed = true;
                }
            }
            entry.categoryKey = category.key;
            await entry.save();
        }
        if (event.categories.some(category => category.key === "legacy-solo")) {
            await TournamentMatch.updateMany({ event: event._id, division: "solo" }, { $set: { division: "legacy-solo" } });
        }
        if (event.categories.some(category => category.key === "legacy-duo")) {
            await TournamentMatch.updateMany({ event: event._id, division: "duo" }, { $set: { division: "legacy-duo" } });
        }
        if (changed) await event.save();
    }

    const bracketEvents = await TournamentEvent.find({ bracketCreatedAt: { $ne: null } }).select("_id categories").lean();
    const synchronizeStoredMatches = async (matches, categoryKeys) => {
        for (const categoryKey of categoryKeys) {
            const categoryMatches = matches.filter(match => match.division === categoryKey);
            synchronizeBracket(categoryMatches);
            for (const match of categoryMatches) await match.save();
        }
    };
    const entryId = entry => entry ? String(entry._id || entry) : null;
    for (const { _id: eventId, categories } of bracketEvents) {
        const entries = await TournamentEntry.find({ event: eventId }).sort({ createdAt: 1, _id: 1 });
        const entriesByCategory = groupEntriesByCategory(entries);
        const activeCategories = Object.entries(entriesByCategory).filter(([, categoryEntries]) => categoryEntries.length > 0);
        let matches = await TournamentMatch.find({ event: eventId })
            .populate("player1", "playerName partnerName categoryKey")
            .populate("player2", "playerName partnerName categoryKey");
        const canBuildCategories = canGenerateBrackets(entries);
        const expectedCounts = new Map(activeCategories.map(([categoryKey, categoryEntries]) => [
            categoryKey,
            2 ** Math.ceil(Math.log2(categoryEntries.length)) - 1
        ]));
        const actualCounts = new Map();
        for (const match of matches) {
            actualCounts.set(match.division, (actualCounts.get(match.division) || 0) + 1);
        }
        const hasExpectedCategoryStructure = canBuildCategories &&
            [...expectedCounts].every(([division, expectedCount]) => actualCounts.get(division) === expectedCount) &&
            matches.length === [...expectedCounts.values()].reduce((total, count) => total + count, 0) &&
            matches.every(match =>
                expectedCounts.has(match.division) &&
                (!match.player1 || getEntryCategoryKey(match.player1) === match.division) &&
                (!match.player2 || getEntryCategoryKey(match.player2) === match.division)
            );
        if (hasExpectedCategoryStructure) {
            await synchronizeStoredMatches(matches, categories.map(category => category.key));
            continue;
        }

        const preservedWinners = new Map();
        for (const match of matches) {
            if (
                match.winner &&
                match.player1 &&
                match.player2 &&
                getEntryCategoryKey(match.player1) === getEntryCategoryKey(match.player2)
            ) {
                const pair = `${match.division}:${[entryId(match.player1), entryId(match.player2)].sort().join(":")}`;
                preservedWinners.set(pair, entryId(match.winner));
            }
        }
        await TournamentMatch.deleteMany({ event: eventId });
        if (canBuildCategories) {
            matches = await TournamentMatch.create(buildBracketMatches(eventId, entriesByCategory));
            for (const [categoryKey] of activeCategories) {
                const categoryMatches = matches.filter(match => match.division === categoryKey);
                const maxRound = Math.max(0, ...categoryMatches.map(match => match.roundNumber));
                for (let roundNumber = 1; roundNumber <= maxRound; roundNumber += 1) {
                    synchronizeBracket(categoryMatches);
                    for (const match of categoryMatches.filter(item => item.roundNumber === roundNumber)) {
                        const players = [entryId(match.player1), entryId(match.player2)];
                        if (!players[0] || !players[1]) continue;
                        const pair = `${categoryKey}:${players.sort().join(":")}`;
                        const winner = preservedWinners.get(pair);
                        if (winner && players.includes(winner)) match.winner = winner;
                    }
                    synchronizeBracket(categoryMatches);
                }
                for (const match of categoryMatches) await match.save();
            }
            console.log(`Separated tournament categories into independent brackets for event ${eventId}.`);
        } else {
            await TournamentEvent.updateOne({ _id: eventId }, { $set: { bracketCreatedAt: null } });
            console.log(`Reopened event ${eventId}; each populated category needs at least two entries.`);
        }
    }

    await TournamentEvent.collection.updateMany(
        { participantFormat: { $exists: true } },
        { $unset: { participantFormat: "" } }
    );

    const indexes = await Booking.collection.indexes();
    const legacyUniqueIndex = indexes.find(index =>
        index.unique &&
        index.key.court === 1 &&
        index.key.bookingDate === 1 &&
        index.key.slotKeys === 1
    );

    if (legacyUniqueIndex) {
        await Booking.collection.dropIndex(legacyUniqueIndex.name);
        console.log("Removed the legacy exclusive court-slot index.");
    }
};

// Middleware
const allowedOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

app.use(cors(allowedOrigins.length ? {
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error("Origin not allowed"));
    }
} : undefined));
if (require.main !== module) {
    app.use(async (req, res, next) => {
        try {
            await connectDatabase();
            next();
        } catch (error) {
            console.error("MongoDB connection failed:", error.message);
            res.status(503).json({ success: false, message: "Database temporarily unavailable" });
        }
    });
}
app.post("/api/bookings/razorpay/webhook", express.raw({ type: "application/json" }), handleRazorpayWebhook);
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads"), { maxAge: "1d" }));
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/courts", courtRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/communities", communityRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/coaching", coachingRoutes);
app.use("/api/admin/coaching", coachingRoutes);

// Test route
app.get("/", (req, res) => {
    res.send("Welcome to Pickleball API!");
});

// Health check
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "Pickleball Backend is Running!",
        database: mongoose.connection.readyState === 1
            ? "Connected"
            : "Disconnected"
    });
});

let databaseReadyPromise;

const connectDatabase = async () => {
    if (mongoose.connection.readyState === 1) return;
    if (!databaseReadyPromise) {
        databaseReadyPromise = mongoose.connect(process.env.MONGO_URI).then(async () => {
            console.log("MongoDB Connected Successfully!");
            await Court.updateMany({ courtType: { $ne: "Indoor" } }, { $set: { courtType: "Indoor" } });
            await prepareBookingIndexes();
        }).catch(error => {
            databaseReadyPromise = undefined;
            throw error;
        });
    }
    await databaseReadyPromise;
};

// Connect database and start the local development server.
const startServer = async () => {
    try {
        await connectDatabase();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("MongoDB Connection Failed:", error.message);
        process.exit(1);
    }
};

if (require.main === module) {
    startServer();
}

module.exports = app;
