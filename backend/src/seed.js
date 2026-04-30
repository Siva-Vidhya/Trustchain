const dotenv = require("dotenv");
dotenv.config();

const { seedCoreData } = require("./utils/seedData");

seedCoreData()
  .then(() => {
    console.log("Supabase seed completed");
    process.exit(0);
  })
  .catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
