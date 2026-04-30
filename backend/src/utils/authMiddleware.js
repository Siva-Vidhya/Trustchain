const jwt = require("jsonwebtoken");

function auth(req, res, next) {
  const headerUserId = req.headers["x-user-id"];
  const headerUserRole = req.headers["x-user-role"] || "user";

  if (headerUserId) {
    req.user = {
      id: headerUserId,
      role: headerUserRole,
      email: req.headers["x-user-email"] || null,
      name: req.headers["x-user-name"] || null,
    };
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid token" });
  }
}

module.exports = auth;
