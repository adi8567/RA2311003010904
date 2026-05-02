const express = require("express");
const { Log } = require("../../../logging_middleware/logger");
const { getSchedule } = require("../controllers/scheduler.controller");

const router = express.Router();

router.use(async (req, _res, next) => {
  await Log("backend", "debug", "route", `${req.method} ${req.originalUrl}`);
  next();
});

router.get("/schedule", getSchedule);

module.exports = router;
