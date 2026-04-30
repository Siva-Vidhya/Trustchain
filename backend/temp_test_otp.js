const http = require('http');
const body = JSON.stringify({ mobile: '9999999999', aadhaar: '123412341234' });
const options = {
  hostname: 'localhost',
  port: 5001,
  path: '/api/auth/send-otp',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  },
};
const req = http.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => { console.log(res.statusCode, data); });
});
req.on('error', (err) => { console.error('REQUEST ERROR', err); });
req.write(body);
req.end();
