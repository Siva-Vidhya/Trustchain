const http = require('http'); 
const body = JSON.stringify({ mobile: '9999999999', aadhaar: '123412341234' }); 
const options = { hostname: 'localhost', port: 5001, path: '/api/auth/request-aadhaar-otp', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }; 
const req = http.request(options, (res) = let data = ''; res.on('data', (chunk) = += chunk); res.on('end', () =, data)); }); 
req.on('error', console.error); 
req.write(body); 
req.end(); 
