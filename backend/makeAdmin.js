require("dotenv").config();
const mongoose = require("mongoose");
const readline = require("readline/promises");
const { stdin, stdout } = require("process");
const Admin = require("./models/Admin");

(async () => {
  const prompt = readline.createInterface({ input: stdin, output: stdout });
  let connected = false;

  try {
    const name = (process.argv[2] || await prompt.question("Admin name: ")).trim();
    const email = (process.argv[3] || await prompt.question("Admin email: ")).toLowerCase().trim();
    const password = await prompt.question("Admin password: ");
    if (!name || !email || password.length < 6) {
      throw new Error("Provide an admin name, email, and password with at least 6 characters.");
    }

    await mongoose.connect(process.env.MONGO_URI);
    connected = true;
    const admin = await Admin.create({ name, email, password });
    console.log(`Separate admin account created for ${admin.email}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    prompt.close();
    if (connected) await mongoose.disconnect();
  }
})();
