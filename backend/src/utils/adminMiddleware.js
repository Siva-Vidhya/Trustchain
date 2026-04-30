function adminOnly(req, res, next) {
  // Development bypass: allow localhost requests for demo
  if (req.hostname === 'localhost' || req.hostname === '127.0.0.1') {
    req.user = req.user || { id: 'demo-admin', role: 'admin' };
    return next();
  }

  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  return next();
}

module.exports = adminOnly;
