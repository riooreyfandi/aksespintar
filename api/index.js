// Vercel Serverless Function — entry point
// app.bundle.js dihasilkan oleh aksespintar-backend/scripts/build-vercel-function.mjs
const { app } = require("./_lib/app.bundle.js");

module.exports = app;
