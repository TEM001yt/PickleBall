const express = require("express");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Court = require("../models/Court");
const TournamentEvent = require("../models/TournamentEvent");
const TournamentEntry = require("../models/TournamentEntry");
const TournamentMatch = require("../models/TournamentMatch");
const { buildBracketMatches, synchronizeBracket } = require("../utils/tournamentBracket");
const {
  getEntryDivision,
  getEntryCategoryKey,
  groupEntriesByCategory,
  canGenerateBrackets,
  entryMatchesCategoryFormat
} = require("../utils/tournamentEntries");
const { getEventDateRange, dateRangesOverlap, getDatesInRange, timeRangesOverlap } = require("../utils/tournamentDates");
const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");
const playerOnly = require("../middleware/playerMiddleware");
const { ensureCourtDayLock, acquireCourtDayLock } = require("../utils/courtDayLock");
const { normalizeSponsors } = require("../utils/tournamentSponsors");
const {
  validatePhone,
  validateOptionalPhone
} = require("../utils/phoneValidation");
const {
  uploadTournamentImage,
  hasValidImageSignature,
  storedImagePath,
  deleteStoredImage
} = require("../middleware/tournamentImageUpload");
const router = express.Router();

const isValidDate = date => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return false;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};

const isEventOpenForManagement = event => getEventDateRange(event).endDate >= new Date().toISOString().slice(0, 10);
const isTournamentOpen = event => isEventOpenForManagement(event);
const entryId = entry => entry ? String(entry._id || entry) : null;

class EventBookingConflict extends Error {}
class EventScheduleConflict extends Error {}
class EventNotFound extends Error {}
class RegistrationClosed extends Error {}
class EntryLimitReached extends Error {}
class TooFewEntries extends Error {}
class DivisionNeedsMoreEntries extends Error {}
class BracketAlreadyCreated extends Error {}
class MatchNotFound extends Error {}
class InvalidMatchWinner extends Error {}
class EntryNotFound extends Error {}
class CategoriesInUse extends Error {}
class CategoryFormatMismatch extends Error {}
class CategoryNotFound extends Error {}

const normalizeCategories = categories => {
  if (!Array.isArray(categories)) return null;
  const keys = new Set();
  const names = new Set();
  const normalized = [];
  for (const category of categories) {
    if (!category || typeof category !== "object") return null;
    const key = typeof category.key === "string" ? category.key.trim() : "";
    const name = typeof category.name === "string" ? category.name.trim() : "";
    const genderDivision = category.genderDivision;
    const format = genderDivision === "mixed" ? "duo" : category.format;
    if (
      !/^[a-z0-9][a-z0-9_-]*$/.test(key) ||
      !name ||
      !["male", "female", "mixed", "open"].includes(genderDivision) ||
      !["solo", "duo"].includes(format) ||
      keys.has(key) ||
      names.has(name.toLocaleLowerCase())
    ) return null;
    keys.add(key);
    names.add(name.toLocaleLowerCase());
    normalized.push({ key, name, genderDivision, format });
  }
  return normalized;
};

const resetBracketIfCreated = async (event, session) => {
  if (!event.bracketCreatedAt) return false;
  await TournamentMatch.deleteMany({ event: event._id }, { session });
  event.bracketCreatedAt = null;
  return true;
};

const serializeEntry = entry => entry ? {
  _id: String(entry._id),
  playerName: entry.playerName,
  partnerName: entry.partnerName || "",
  categoryKey: getEntryCategoryKey(entry),
  phone: entry.phone || "",
  partnerPhone: entry.partnerPhone || "",
  addedByAdmin: Boolean(entry.addedByAdmin)
} : null;

const getEventDetails = async (event, includeEntries) => {
  const eventDateRange = getEventDateRange(event);
  const entries = await TournamentEntry.find({ event: event._id }).sort({ createdAt: 1, _id: 1 });
  const entriesByCategory = groupEntriesByCategory(entries);
  const categories = (event.categories || []).map(category => ({
    ...category.toObject(),
    participantCount: (entriesByCategory[category.key] || []).length
  }));
  const soloCount = entries.filter(entry => getEntryDivision(entry) === "solo").length;
  const duoCount = entries.length - soloCount;
  const matches = await TournamentMatch.find({ event: event._id })
    .sort({ division: 1, roundNumber: 1, matchNumber: 1 })
    .populate("player1", "playerName partnerName categoryKey")
    .populate("player2", "playerName partnerName categoryKey")
    .populate("winner", "playerName partnerName categoryKey");
  const result = {
    ...event.toObject(),
    ...eventDateRange,
    participantCount: entries.length,
    soloCount,
    duoCount,
    categories,
    categoryCounts: Object.fromEntries(categories.map(category => [category.key, category.participantCount])),
    canManageEntries: isEventOpenForManagement(event),
    registrationOpen: categories.length > 0 && isTournamentOpen(event) && entries.length < event.maxEntries,
    matches: matches.map(match => ({
      _id: String(match._id),
      division: match.division,
      roundNumber: match.roundNumber,
      matchNumber: match.matchNumber,
      isBye: match.isBye,
      status: match.status,
      player1: serializeEntry(match.player1),
      player2: serializeEntry(match.player2),
      winner: serializeEntry(match.winner),
      score: match.score || ""
    }))
  };
  delete result.eventDate;
  delete result.participantFormat;
  if (includeEntries) result.entries = entries.map(serializeEntry);
  return result;
};

const sortEventDetails = events => events.sort((first, second) =>
  first.startDate.localeCompare(second.startDate) || first.title.localeCompare(second.title)
);

const lockEventForUpdate = async (eventId, session) => {
  const event = await TournamentEvent.findById(eventId).session(session);
  if (!event) throw new EventNotFound();
  await TournamentEvent.updateOne({ _id: eventId }, { $inc: { registrationVersion: 1 } }, { session });
  return TournamentEvent.findById(eventId).session(session);
};

const cleanupUploadedImage = async file => {
  if (!file) return;
  try {
    await deleteStoredImage(storedImagePath(file));
  } catch (error) {
    console.error("Tournament image cleanup error:", error);
  }
};

router.get("/", async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const events = await TournamentEvent.find({
      $or: [
        { endDate: { $gte: today } },
        { endDate: { $exists: false }, eventDate: { $gte: today } }
      ]
    }).sort({ startDate: 1, eventDate: 1 });
    const details = [];
    for (const event of events) details.push(await getEventDetails(event, false));
    res.json({ success: true, events: sortEventDetails(details) });
  } catch (error) {
    console.error("Fetch events error:", error);
    res.status(500).json({ success: false, message: "Could not load events" });
  }
});

router.get("/my-entries", protect, playerOnly, async (req, res) => {
  try {
    const entries = await TournamentEntry.find({ user: req.user._id }).select("event");
    res.json({ success: true, eventIds: entries.map(entry => String(entry.event)) });
  } catch (error) {
    console.error("Player tournament entries error:", error);
    res.status(500).json({ success: false, message: "Could not load your tournament entries" });
  }
});

router.get("/manage", protect, adminOnly, async (req, res) => {
  try {
    const events = await TournamentEvent.find().sort({ startDate: 1, eventDate: 1 });
    const details = [];
    for (const event of events) details.push(await getEventDetails(event, false));
    res.json({ success: true, events: sortEventDetails(details) });
  } catch (error) {
    console.error("Admin events error:", error);
    res.status(500).json({ success: false, message: "Could not load event management" });
  }
});

router.get("/:id/manage", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid event ID" });
    const event = await TournamentEvent.findById(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: "Event not found" });
    res.json({ success: true, event: await getEventDetails(event, true) });
  } catch (error) {
    console.error("Event management detail error:", error);
    res.status(500).json({ success: false, message: "Could not load event details" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid event ID" });
    const event = await TournamentEvent.findById(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: "Event not found" });
    res.json({ success: true, event: await getEventDetails(event, false) });
  } catch (error) {
    console.error("Event detail error:", error);
    res.status(500).json({ success: false, message: "Could not load event details" });
  }
});

router.patch("/:id/categories", protect, adminOnly, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid event ID" });
  const categories = normalizeCategories(req.body?.categories);
  if (!categories) return res.status(400).json({ success: false, message: "Provide valid categories with unique names and keys." });

  const session = await mongoose.startSession();
  let bracketReset = false;
  try {
    await session.withTransaction(async () => {
      const event = await lockEventForUpdate(req.params.id, session);
      if (!isEventOpenForManagement(event)) throw new RegistrationClosed();
      const entries = await TournamentEntry.find({ event: event._id }).session(session);
      const nextKeys = new Set(categories.map(category => category.key));
      if (entries.some(entry => !nextKeys.has(getEntryCategoryKey(entry)))) throw new CategoriesInUse();
      const categoryByKey = new Map(categories.map(category => [category.key, category]));
      if (entries.some(entry => !entryMatchesCategoryFormat(entry, categoryByKey.get(getEntryCategoryKey(entry))))) {
        throw new CategoryFormatMismatch();
      }

      const currentCategories = event.categories.map(category => ({
        key: category.key,
        name: category.name,
        genderDivision: category.genderDivision,
        format: category.format
      }));
      const sortCategories = items => items.slice().sort((first, second) => first.key.localeCompare(second.key));
      const changed = JSON.stringify(sortCategories(currentCategories)) !== JSON.stringify(sortCategories(categories));
      if (changed) {
        bracketReset = await resetBracketIfCreated(event, session);
        event.categories = categories;
        await event.save({ session });
      }
    });
    const event = await TournamentEvent.findById(req.params.id);
    res.json({
      success: true,
      message: bracketReset
        ? "Categories updated. The existing bracket and winners were cleared; generate a new bracket."
        : "Categories updated.",
      event: await getEventDetails(event, true)
    });
  } catch (error) {
    if (error instanceof EventNotFound) return res.status(404).json({ success: false, message: "Event not found" });
    if (error instanceof RegistrationClosed) return res.status(409).json({ success: false, message: "Categories can only be managed before the event ends" });
    if (error instanceof CategoriesInUse) return res.status(409).json({ success: false, message: "Move participants out of a category before removing it." });
    if (error instanceof CategoryFormatMismatch) return res.status(409).json({ success: false, message: "A category's singles or doubles format cannot change while its participants do not match." });
    console.error("Update tournament categories error:", error);
    res.status(500).json({ success: false, message: "Could not update tournament categories" });
  } finally {
    await session.endSession();
  }
});

router.post("/", protect, adminOnly, uploadTournamentImage, async (req, res) => {
  const {
    title,
    startDate,
    endDate,
    startTime,
    endTime,
    details,
    maxEntries = 16,
    categories: requestedCategories
  } = req.body || {};
  const entryLimit = Number(maxEntries);
  const categories = normalizeCategories(requestedCategories === undefined ? [] : requestedCategories);
  const sponsors = normalizeSponsors(req.body?.sponsors);
  if (req.file && !(await hasValidImageSignature(req.file))) {
    await cleanupUploadedImage(req.file);
    return res.status(400).json({ success: false, message: "The uploaded file is not a valid JPG, PNG, or WebP image." });
  }
  if (
    typeof title !== "string" || !title.trim() ||
    typeof details !== "string" || !details.trim() ||
    !isValidDate(startDate) ||
    !isValidDate(endDate) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime || "") ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime || "") ||
    startTime >= endTime ||
    startDate < new Date().toISOString().slice(0, 10) ||
    endDate < startDate ||
    !Number.isInteger(entryLimit) || entryLimit < 2 || entryLimit > 128 ||
    !categories ||
    !sponsors
  ) {
    await cleanupUploadedImage(req.file);
    return res.status(400).json({ success: false, message: "Provide valid event details, dates, times, a participant limit from 2 to 128, and valid categories." });
  }

  let session;
  try {
    const eventDates = getDatesInRange(startDate, endDate);
    const activeCourts = await Court.find({ isActive: true }).select("_id").sort({ _id: 1 });
    for (const court of activeCourts) {
      for (const date of eventDates) await ensureCourtDayLock(court._id, date);
    }

    session = await mongoose.startSession();
    let event;
    await session.withTransaction(async () => {
      for (const court of activeCourts) {
        for (const date of eventDates) await acquireCourtDayLock(court._id, date, session);
      }

      const courtIds = activeCourts.map(court => court._id);
      const bookings = await Booking.find({
        court: { $in: courtIds },
        bookingDate: { $gte: startDate, $lte: endDate },
        status: "Confirmed"
      }).session(session);
      const existingEvents = await TournamentEvent.find({
        $or: [
          { startDate: { $lte: endDate }, endDate: { $gte: startDate } },
          { startDate: { $exists: false }, eventDate: { $gte: startDate, $lte: endDate } }
        ]
      }).session(session);
      const conflictingBookings = bookings.filter(booking => {
        const bookingEndTime = booking.endTime ||
          `${String(Number((booking.startTime || "00:00").slice(0, 2)) + Number(booking.durationHours || 1)).padStart(2, "0")}:00`;
        return timeRangesOverlap(startTime, endTime, booking.startTime, bookingEndTime);
      });
      if (conflictingBookings.length > 0) {
        throw new EventBookingConflict();
      }
      if (existingEvents.some(existing => {
        const range = getEventDateRange(existing);
        if (!dateRangesOverlap({ startDate, endDate }, range)) return false;
        return timeRangesOverlap(
          startTime,
          endTime,
          existing.startTime || "05:00",
          existing.endTime || "23:00"
        );
      })) {
        throw new EventScheduleConflict();
      }

      const [created] = await TournamentEvent.create([{
        title: title.trim(),
        startDate,
        endDate,
        startTime,
        endTime,
        details: details.trim(),
        image: req.file ? storedImagePath(req.file) : "",
        sponsors,
        maxEntries: entryLimit,
        categories,
        createdBy: req.admin._id
      }], { session });
      event = created;
    });

    res.status(201).json({ success: true, message: "Tournament event added and all active courts blocked for the selected dates.", event });
  } catch (error) {
    await cleanupUploadedImage(req.file);
    if (error instanceof EventBookingConflict) {
      return res.status(409).json({ success: false, message: "Confirmed bookings already exist on one or more selected dates. Choose another date range." });
    }
    if (error instanceof EventScheduleConflict) {
      return res.status(409).json({ success: false, message: "Another tournament already overlaps the selected dates." });
    }
    console.error("Create event error:", error);
    res.status(500).json({ success: false, message: "Could not create tournament event" });
  } finally {
    if (session) await session.endSession();
  }
});

router.patch("/:id/promotion", protect, adminOnly, uploadTournamentImage, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    await cleanupUploadedImage(req.file);
    return res.status(400).json({ success: false, message: "Invalid event ID" });
  }
  if (req.file && !(await hasValidImageSignature(req.file))) {
    await cleanupUploadedImage(req.file);
    return res.status(400).json({ success: false, message: "The uploaded file is not a valid JPG, PNG, or WebP image." });
  }
  const sponsors = req.body?.sponsors === undefined ? undefined : normalizeSponsors(req.body.sponsors);
  if (sponsors === null || (!req.file && req.body?.removeImage !== "true" && sponsors === undefined)) {
    await cleanupUploadedImage(req.file);
    return res.status(400).json({ success: false, message: "Provide valid sponsor details or an image update." });
  }
  try {
    const event = await TournamentEvent.findById(req.params.id);
    if (!event) {
      await cleanupUploadedImage(req.file);
      return res.status(404).json({ success: false, message: "Event not found" });
    }
    const previousImage = event.image;
    if (sponsors !== undefined) event.sponsors = sponsors;
    if (req.file) event.image = storedImagePath(req.file);
    else if (req.body?.removeImage === "true") event.image = "";
    await event.save();
    if (previousImage && previousImage !== event.image) {
      try {
        await deleteStoredImage(previousImage);
      } catch (error) {
        console.error("Replaced tournament image cleanup error:", error);
      }
    }
    res.json({
      success: true,
      message: "Tournament image and sponsor details updated.",
      event: await getEventDetails(event, true)
    });
  } catch (error) {
    await cleanupUploadedImage(req.file);
    console.error("Update tournament promotion error:", error);
    res.status(500).json({ success: false, message: "Could not update tournament image and sponsors" });
  }
});

const addEntry = async ({ eventId, user, playerName, partnerName, categoryKey, phone = "", partnerPhone = "", addedByAdmin }) => {
  const session = await mongoose.startSession();
  let entry;
  let bracketReset = false;
  try {
    await session.withTransaction(async () => {
      const event = await lockEventForUpdate(eventId, session);
      if (!isEventOpenForManagement(event)) throw new RegistrationClosed();
      const category = event.categories.find(item => item.key === categoryKey);
      if (!category) throw new CategoryNotFound();
      if (!entryMatchesCategoryFormat({ partnerName }, category)) throw new CategoryFormatMismatch();
      const entryCount = await TournamentEntry.countDocuments({ event: eventId }).session(session);
      if (entryCount >= event.maxEntries) throw new EntryLimitReached();
      bracketReset = await resetBracketIfCreated(event, session);
      const [created] = await TournamentEntry.create([{
        event: eventId,
        ...(user ? { user } : {}),
        playerName: playerName.trim(),
        partnerName: partnerName.trim(),
        categoryKey,
        phone: phone.trim(),
        partnerPhone: partnerPhone.trim(),
        addedByAdmin
      }], { session });
      entry = created;
      if (bracketReset) await event.save({ session });
    });
    return { entry, bracketReset };
  } finally {
    await session.endSession();
  }
};

const respondToEntryError = (error, res) => {
  if (error instanceof EventNotFound) return res.status(404).json({ success: false, message: "Event not found" });
  if (error instanceof RegistrationClosed) return res.status(409).json({ success: false, message: "Registration is closed for this event" });
  if (error instanceof EntryLimitReached) return res.status(409).json({ success: false, message: "This event has reached its participant limit" });
  if (error instanceof CategoryNotFound) return res.status(400).json({ success: false, message: "Select a valid event category" });
  if (error instanceof CategoryFormatMismatch) return res.status(400).json({ success: false, message: "A partner name is required for doubles categories and must be empty for singles categories." });
  if (error.code === 11000) return res.status(409).json({ success: false, message: "You are already registered for this event" });
  console.error("Tournament registration error:", error);
  return res.status(500).json({ success: false, message: "Could not register tournament entry" });
};

router.post("/:id/register", protect, playerOnly, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid event ID" });
  const submittedPlayerName = req.body?.playerName;
  const playerName = submittedPlayerName === undefined
    ? req.user.name
    : typeof submittedPlayerName === "string" ? submittedPlayerName.trim() : "";
  const partnerName = typeof req.body?.partnerName === "string" ? req.body.partnerName : "";
  const categoryKey = typeof req.body?.categoryKey === "string" ? req.body.categoryKey.trim() : "";
  const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const partnerPhone = typeof req.body?.partnerPhone === "string" ? req.body.partnerPhone.trim() : "";
  if (!playerName || playerName.length > 120) {
    return res.status(400).json({ success: false, message: "Provide a player name up to 120 characters." });
  }
  let phoneNormalized = "";
  let partnerPhoneNormalized = "";
  try {
    phoneNormalized = validatePhone(phone);
  } catch (phoneError) {
    return res.status(400).json({ success: false, message: phoneError.message });
  }
  if (partnerPhone) {
    try {
      partnerPhoneNormalized = validateOptionalPhone(partnerPhone);
    } catch (phoneError) {
      return res.status(400).json({ success: false, message: phoneError.message });
    }
  }
  try {
    const { entry, bracketReset } = await addEntry({
      eventId: req.params.id,
      user: req.user._id,
      playerName,
      partnerName,
      categoryKey,
      phone: phoneNormalized,
      partnerPhone: partnerPhoneNormalized,
      addedByAdmin: false
    });
    // Update user's phone if not already set
    if (phoneNormalized && !req.user.phone) {
      const User = require("../models/User");
      await User.findByIdAndUpdate(req.user._id, { phone: phoneNormalized });
    }
    res.status(201).json({
      success: true,
      message: bracketReset
        ? "You are registered. The existing bracket was cleared and can be regenerated by the tournament admin."
        : "You are registered for the tournament.",
      entry: serializeEntry(entry)
    });
  } catch (error) {
    respondToEntryError(error, res);
  }
});

router.post("/:id/entries", protect, adminOnly, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid event ID" });
  const { playerName, partnerName = "", categoryKey, phone = "", partnerPhone = "" } = req.body || {};
  if (typeof playerName !== "string" || !playerName.trim() || typeof partnerName !== "string" || typeof categoryKey !== "string") {
    return res.status(400).json({ success: false, message: "Provide a player name, category, and a partner name for doubles categories." });
  }
  let phoneNormalized = "";
  let partnerPhoneNormalized = "";
  try {
    phoneNormalized = validatePhone(phone);
  } catch (phoneError) {
    return res.status(400).json({ success: false, message: phoneError.message });
  }
  if (partnerPhone) {
    try {
      partnerPhoneNormalized = validateOptionalPhone(partnerPhone);
    } catch (phoneError) {
      return res.status(400).json({ success: false, message: phoneError.message });
    }
  }
  try {
    const { entry, bracketReset } = await addEntry({
      eventId: req.params.id,
      playerName,
      partnerName,
      categoryKey: categoryKey.trim(),
      phone: phoneNormalized,
      partnerPhone: partnerPhoneNormalized,
      addedByAdmin: true
    });
    res.status(201).json({
      success: true,
      message: bracketReset ? "Participant added. The existing bracket and winners were cleared; generate a new bracket." : "Participant added.",
      entry: serializeEntry(entry)
    });
  } catch (error) {
    respondToEntryError(error, res);
  }
});

router.patch("/:id/entries/:entryId", protect, adminOnly, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.entryId)) {
    return res.status(400).json({ success: false, message: "Invalid event or participant ID" });
  }
  const { playerName, partnerName = "", categoryKey, phone = "", partnerPhone = "" } = req.body || {};
  if (typeof playerName !== "string" || !playerName.trim() || typeof partnerName !== "string" || (categoryKey !== undefined && typeof categoryKey !== "string")) {
    return res.status(400).json({ success: false, message: "Provide a player name, category, and a partner name for doubles categories." });
  }
  let phoneNormalized = "";
  let partnerPhoneNormalized = "";
  try {
    // Phone is required for admin edits, so use validatePhone
    phoneNormalized = validatePhone(phone);
  } catch (phoneError) {
    return res.status(400).json({ success: false, message: phoneError.message });
  }
  if (partnerPhone) {
    try {
      partnerPhoneNormalized = validateOptionalPhone(partnerPhone);
    } catch (phoneError) {
      return res.status(400).json({ success: false, message: phoneError.message });
    }
  }

  const session = await mongoose.startSession();
  let bracketReset = false;
  try {
    await session.withTransaction(async () => {
      const event = await lockEventForUpdate(req.params.id, session);
      if (!isEventOpenForManagement(event)) throw new RegistrationClosed();
      const entry = await TournamentEntry.findOne({ _id: req.params.entryId, event: event._id }).session(session);
      if (!entry) throw new EntryNotFound();
      const selectedCategoryKey = typeof categoryKey === "string" ? categoryKey.trim() : getEntryCategoryKey(entry);
      const category = event.categories.find(item => item.key === selectedCategoryKey);
      if (!category) throw new CategoryNotFound();
      if (!entryMatchesCategoryFormat({ partnerName }, category)) throw new CategoryFormatMismatch();
      bracketReset = await resetBracketIfCreated(event, session);
      entry.playerName = playerName.trim();
      entry.partnerName = partnerName.trim();
      entry.categoryKey = selectedCategoryKey;
      entry.phone = phoneNormalized;
      entry.partnerPhone = partnerPhoneNormalized;
      await entry.save({ session });
      if (bracketReset) await event.save({ session });
    });
    const event = await TournamentEvent.findById(req.params.id);
    res.json({
      success: true,
      message: bracketReset
        ? "Participant updated. The existing bracket and winners were cleared; generate a new bracket."
        : "Participant updated.",
      event: await getEventDetails(event, true)
    });
  } catch (error) {
    if (error instanceof EventNotFound) return res.status(404).json({ success: false, message: "Event not found" });
    if (error instanceof EntryNotFound) return res.status(404).json({ success: false, message: "Participant not found" });
    if (error instanceof RegistrationClosed) return res.status(409).json({ success: false, message: "Participants can only be managed before the event ends" });
    if (error instanceof CategoryNotFound) return res.status(400).json({ success: false, message: "Select a valid event category" });
    if (error instanceof CategoryFormatMismatch) return res.status(400).json({ success: false, message: "A partner name is required for doubles categories and must be empty for singles categories." });
    console.error("Update tournament participant error:", error);
    res.status(500).json({ success: false, message: "Could not update participant" });
  } finally {
    await session.endSession();
  }
});

router.delete("/:id/entries/:entryId", protect, adminOnly, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.entryId)) {
    return res.status(400).json({ success: false, message: "Invalid event or participant ID" });
  }

  const session = await mongoose.startSession();
  let bracketReset = false;
  try {
    await session.withTransaction(async () => {
      const event = await lockEventForUpdate(req.params.id, session);
      if (!isEventOpenForManagement(event)) throw new RegistrationClosed();
      bracketReset = await resetBracketIfCreated(event, session);
      const entry = await TournamentEntry.findOneAndDelete(
        { _id: req.params.entryId, event: event._id },
        { session }
      );
      if (!entry) throw new EntryNotFound();
      if (bracketReset) await event.save({ session });
    });
    const event = await TournamentEvent.findById(req.params.id);
    res.json({
      success: true,
      message: bracketReset
        ? "Participant removed. The existing bracket and winners were cleared; generate a new bracket."
        : "Participant removed.",
      event: await getEventDetails(event, true)
    });
  } catch (error) {
    if (error instanceof EventNotFound) return res.status(404).json({ success: false, message: "Event not found" });
    if (error instanceof EntryNotFound) return res.status(404).json({ success: false, message: "Participant not found" });
    if (error instanceof RegistrationClosed) return res.status(409).json({ success: false, message: "Participants can only be managed before the event ends" });
    console.error("Remove tournament participant error:", error);
    res.status(500).json({ success: false, message: "Could not remove participant" });
  } finally {
    await session.endSession();
  }
});

router.post("/:id/bracket", protect, adminOnly, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid event ID" });
  let session;
  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      const event = await lockEventForUpdate(req.params.id, session);
      if (event.bracketCreatedAt) throw new BracketAlreadyCreated();
      const entries = await TournamentEntry.find({ event: event._id }).sort({ createdAt: 1, _id: 1 }).session(session);
      if (entries.length < 2) throw new TooFewEntries();
      if (!canGenerateBrackets(entries)) throw new DivisionNeedsMoreEntries();
      const entriesByCategory = groupEntriesByCategory(entries);
      const matches = buildBracketMatches(event._id, entriesByCategory);
      await TournamentMatch.create(matches, { session, ordered: true });
      const allMatches = await TournamentMatch.find({ event: event._id }).sort({ division: 1, roundNumber: 1, matchNumber: 1 }).session(session);
      for (const categoryKey of Object.keys(entriesByCategory)) {
        const categoryMatches = allMatches.filter(match => match.division === categoryKey);
        synchronizeBracket(categoryMatches);
        for (const match of categoryMatches) await match.save({ session });
      }
      event.bracketCreatedAt = new Date();
      await event.save({ session });
    });
    const event = await TournamentEvent.findById(req.params.id);
    res.json({ success: true, message: "Independent brackets generated for each category. Winners advance when results are selected.", event: await getEventDetails(event, true) });
  } catch (error) {
    if (error instanceof EventNotFound) return res.status(404).json({ success: false, message: "Event not found" });
    if (error instanceof BracketAlreadyCreated) return res.status(409).json({ success: false, message: "The bracket has already been generated" });
    if (error instanceof TooFewEntries) return res.status(409).json({ success: false, message: "At least two participants are required to create a bracket" });
    if (error instanceof DivisionNeedsMoreEntries) return res.status(409).json({ success: false, message: "Each populated category needs at least two entries. Add another participant to every category before generating brackets." });
    console.error("Generate tournament bracket error:", error);
    res.status(500).json({ success: false, message: "Could not generate bracket" });
  } finally {
    if (session) await session.endSession();
  }
});

router.post("/:id/randomize-bracket", protect, adminOnly, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid event ID" });
  let session;
  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      const event = await lockEventForUpdate(req.params.id, session);
      if (!isEventOpenForManagement(event)) throw new RegistrationClosed();

      const existingMatches = await TournamentMatch.find({ event: event._id }).session(session);
      if (existingMatches.some(match => Boolean(match.winner) && !match.isBye)) {
        throw new Error("Cannot randomize bracket after winners have been declared.");
      }

      const entries = await TournamentEntry.find({ event: event._id }).sort({ createdAt: 1, _id: 1 }).session(session);
      if (entries.length < 2) throw new TooFewEntries();
      if (!canGenerateBrackets(entries)) throw new DivisionNeedsMoreEntries();

      if (existingMatches.length > 0) {
        await TournamentMatch.deleteMany({ event: event._id }, { session });
      }

      const entriesByCategory = groupEntriesByCategory(entries);
      const matches = buildBracketMatches(event._id, entriesByCategory);
      await TournamentMatch.create(matches, { session, ordered: true });
      const allMatches = await TournamentMatch.find({ event: event._id }).sort({ division: 1, roundNumber: 1, matchNumber: 1 }).session(session);
      for (const categoryKey of Object.keys(entriesByCategory)) {
        const categoryMatches = allMatches.filter(match => match.division === categoryKey);
        synchronizeBracket(categoryMatches);
        for (const match of categoryMatches) await match.save({ session });
      }
      if (!event.bracketCreatedAt) {
        event.bracketCreatedAt = new Date();
        await event.save({ session });
      }
    });
    const event = await TournamentEvent.findById(req.params.id);
    res.json({ success: true, message: "Bracket draw randomized with fresh matchups.", event: await getEventDetails(event, true) });
  } catch (error) {
    if (error instanceof EventNotFound) return res.status(404).json({ success: false, message: "Event not found" });
    if (error.message === "Cannot randomize bracket after winners have been declared.") {
      return res.status(400).json({ success: false, message: error.message });
    }
    if (error instanceof RegistrationClosed) return res.status(409).json({ success: false, message: "Bracket can only be randomized before the event ends" });
    if (error instanceof TooFewEntries) return res.status(409).json({ success: false, message: "At least two participants are required to create a bracket" });
    if (error instanceof DivisionNeedsMoreEntries) return res.status(409).json({ success: false, message: "Each populated category needs at least two entries. Add another participant to every category before generating brackets." });
    console.error("Randomize tournament bracket error:", error);
    res.status(500).json({ success: false, message: "Could not randomize bracket" });
  } finally {
    if (session) await session.endSession();
  }
});

router.patch("/matches/:matchId/winner", protect, adminOnly, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.matchId)) return res.status(400).json({ success: false, message: "Invalid match ID" });
  const { winnerId, score } = req.body || {};
  if (winnerId !== null && winnerId !== "" && !mongoose.isValidObjectId(winnerId)) {
    return res.status(400).json({ success: false, message: "Invalid advancing participant" });
  }
  // Optional short score (e.g. "11-8, 11-6") shown next to the winner.
  const normalizedScore = typeof score === "string" ? score.trim().slice(0, 40) : "";

  // Parse score into games: [[top1, bottom1], [top2, bottom2], ...]
  const parseScore = scoreStr => {
    if (!scoreStr) return [];
    return String(scoreStr)
      .split(",")
      .map(game => game.split("-").map(part => part.trim()))
      .filter(parts => parts.length === 2 && parts.every(part => /^\d+$/.test(part)));
  };
  const games = parseScore(normalizedScore);

  // Validate scores: both must be present, whole numbers 0-99, and not tied.
  if (normalizedScore) {
    if (games.length !== 1) {
      return res.status(400).json({ success: false, message: "Score must be a single game (e.g. 11-8)." });
    }
    const [top, bottom] = games[0];
    if (top === undefined || bottom === undefined) {
      return res.status(400).json({ success: false, message: "Both player scores are required." });
    }
    const topNum = Number(top), bottomNum = Number(bottom);
    if (topNum < 0 || topNum > 99 || bottomNum < 0 || bottomNum > 99) {
      return res.status(400).json({ success: false, message: "Scores must be between 0 and 99." });
    }
    if (topNum === bottomNum) {
      return res.status(400).json({ success: false, message: "Scores cannot be tied." });
    }
  }
  const hasBothSidesScored = games.length > 0 && games.every(g => g[0] !== "" && g[1] !== "");

  let session;
  try {
    session = await mongoose.startSession();
    let eventId;
    await session.withTransaction(async () => {
      const match = await TournamentMatch.findById(req.params.matchId).session(session);
      if (!match) throw new MatchNotFound();
      eventId = match.event;
      const p1 = entryId(match.player1);
      const p2 = entryId(match.player2);

      // Determine winner: if both sides scored, auto-pick higher scorer;
      // otherwise accept clicked winner (or null to clear).
      let selectedWinner = winnerId ? String(winnerId) : null;
      if (hasBothSidesScored) {
        // Count games won, tie-break total points
        let topWins = 0, bottomWins = 0, topTotal = 0, bottomTotal = 0;
        for (const [top, bottom] of games) {
          const t = Number(top), b = Number(bottom);
          topTotal += t; bottomTotal += b;
          if (t > b) topWins++; else if (b > t) bottomWins++;
        }
        const derivedWinner = topWins > bottomWins || (topWins === bottomWins && topTotal >= bottomTotal) ? p1 : p2;
        // If user clicked a winner but it's the lower scorer, override with derived winner
        if (selectedWinner && selectedWinner !== derivedWinner) {
          selectedWinner = derivedWinner;
        } else if (!selectedWinner) {
          selectedWinner = derivedWinner;
        }
      }
      if (selectedWinner && selectedWinner !== p1 && selectedWinner !== p2) {
        throw new InvalidMatchWinner();
      }
      match.winner = selectedWinner;
      match.score = selectedWinner ? normalizedScore : "";
      await match.save({ session });
      const matches = await TournamentMatch.find({ event: match.event, division: match.division })
        .sort({ roundNumber: 1, matchNumber: 1 })
        .session(session);
      synchronizeBracket(matches);
      for (const currentMatch of matches) await currentMatch.save({ session });
    });
    const event = await TournamentEvent.findById(eventId);
    res.json({ success: true, message: "Advancement updated.", event: await getEventDetails(event, true) });
  } catch (error) {
    if (error instanceof MatchNotFound) return res.status(404).json({ success: false, message: "Match not found" });
    if (error instanceof InvalidMatchWinner) return res.status(400).json({ success: false, message: "Select one of the players in this match" });
    console.error("Update match advancement error:", error);
    res.status(500).json({ success: false, message: "Could not update advancement" });
  } finally {
    if (session) await session.endSession();
  }
});

router.delete("/:id", protect, adminOnly, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid event ID" });
  }

  let session;
  try {
    const existing = await TournamentEvent.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "Event not found" });
    const eventDates = getDatesInRange(
      getEventDateRange(existing).startDate,
      getEventDateRange(existing).endDate
    );
    const activeCourts = await Court.find({ isActive: true }).select("_id").sort({ _id: 1 });
    for (const court of activeCourts) {
      for (const date of eventDates) await ensureCourtDayLock(court._id, date);
    }

    session = await mongoose.startSession();
    let deleted = false;
    await session.withTransaction(async () => {
      for (const court of activeCourts) {
        for (const date of eventDates) await acquireCourtDayLock(court._id, date, session);
      }
      const event = await TournamentEvent.findById(req.params.id).session(session);
      if (!event) return;
      await TournamentEntry.deleteMany({ event: event._id }, { session });
      await TournamentMatch.deleteMany({ event: event._id }, { session });
      await event.deleteOne({ session });
      deleted = true;
    });
    if (!deleted) return res.status(404).json({ success: false, message: "Event not found" });
    try {
      await deleteStoredImage(existing.image);
    } catch (error) {
      console.error("Deleted tournament image cleanup error:", error);
    }
    res.json({ success: true, message: "Event and tournament entries removed" });
  } catch (error) {
    console.error("Delete event error:", error);
    res.status(500).json({ success: false, message: "Could not remove event" });
  } finally {
    if (session) await session.endSession();
  }
});

module.exports = router;
