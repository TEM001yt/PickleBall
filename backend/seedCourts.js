require("dotenv").config();
const mongoose = require("mongoose");
const Court = require("./models/Court");
const courts = [
  { name: "Court 1", courtType: "Indoor", hourlyRate: 600 },
  { name: "Court 2", courtType: "Indoor", hourlyRate: 600 },
  { name: "Court 3", courtType: "Indoor", hourlyRate: 600 }
];
(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    for (const court of courts) {
      await Court.updateOne(
        { name: court.name },
        { $setOnInsert: { ...court, isActive: true, hourlyRate: 600 } },
        { upsert: true }
      );
    }
    console.log("Starter pickleball courts are ready at ₹600/hour.");
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { await mongoose.disconnect(); }
})();
