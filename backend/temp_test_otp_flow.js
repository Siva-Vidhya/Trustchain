const http = require('http');

function requestOtp(mobile, aadhaar) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ mobile, aadhaar });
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
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        resolve({ status: res.statusCode, body: data });
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function verifyOtp(mobile, otp) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ mobile, otp });
    const options = {
      hostname: 'localhost',
      port: 5001,
      path: '/api/auth/verify-otp',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    };
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        resolve({ status: res.statusCode, body: data });
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

(async () => {
  try {
    const mobile = '9999999999';
    const aadhaar = '123412341234';
    const requestRes = await requestOtp(mobile, aadhaar);
    console.log('REQUEST', requestRes.status, requestRes.body);
    const otp = '123456'; // Use the fixed demo OTP
    const verifyRes = await verifyOtp('+91' + mobile, otp);
    console.log('VERIFY', verifyRes.status, verifyRes.body);
  } catch (err) {
    console.error(err);
  }
})();
