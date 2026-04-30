const http = require('http');

let userToken = '';
let orderId = '';

// Step 1: Signup
console.log('✓ STEP 1: Signing up...');
const timestamp = Date.now();
const signupData = JSON.stringify({
  name: 'Return Tester',
  email: `tester${timestamp}@nemo.com`,
  password: 'TestPass123',
  aadhaarId: `TEST-${timestamp}`
});

const signupReq = http.request({
  hostname: 'localhost',
  port: 5000,
  path: '/api/auth/signup',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(signupData)
  }
}, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    try {
      const signupResp = JSON.parse(data);
      if (signupResp.token && signupResp.user) {
        userToken = signupResp.token;
        console.log('✓ Signup successful. Token:', userToken.slice(0, 20) + '...');
        
        // Step 2: Get first product
        console.log('\n✓ STEP 2: Fetching products...');
        http.get('http://localhost:5000/api/products', (res) => {
          let prodData = '';
          res.on('data', chunk => prodData += chunk);
          res.on('end', () => {
            const products = JSON.parse(prodData);
            if (products.length > 0) {
              const firstProduct = products[0];
              console.log(`✓ Got ${products.length} products. First: ${firstProduct.title}`);
              
              // Step 3: Checkout to create an order
              console.log('\n✓ STEP 3: Creating order via checkout...');
              const checkoutData = JSON.stringify({
                products: [{ product_id: firstProduct._id, quantity: 1 }]
              });
              
              const checkoutReq = http.request({
                hostname: 'localhost',
                port: 5000,
                path: '/api/orders/checkout',
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${userToken}`,
                  'Content-Length': Buffer.byteLength(checkoutData)
                }
              }, (res) => {
                let checkoutData = '';
                res.on('data', chunk => checkoutData += chunk);
                res.on('end', () => {
                  try {
                    const checkoutResp = JSON.parse(checkoutData);
                    orderId = checkoutResp._id;
                    console.log('✓ Order created. ID:', orderId.slice(0, 8));
                    
                    // Step 4: Request OTP for return
                    console.log('\n✓ STEP 4: Requesting OTP...');
                    const otpData = JSON.stringify({ orderId });
                    const otpReq = http.request({
                      hostname: 'localhost',
                      port: 5000,
                      path: '/api/returns/request-otp',
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${userToken}`,
                        'Content-Length': Buffer.byteLength(otpData)
                      }
                    }, (res) => {
                      let otpResp = '';
                      res.on('data', chunk => otpResp += chunk);
                      res.on('end', () => {
                        try {
                          const otpResult = JSON.parse(otpResp);
                          const otp = otpResult.otp;
                          console.log('✓ OTP generated:', otp);
                          
                          // Step 5: Submit return
                          console.log('\n✓ STEP 5: Submitting return...');
                          const returnData = JSON.stringify({
                            orderId,
                            reason: 'Item arrived defective',
                            reasonType: 'defective',
                            otpInput: otp
                          });
                          
                          const returnReq = http.request({
                            hostname: 'localhost',
                            port: 5000,
                            path: '/api/returns/submit',
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                              'Authorization': `Bearer ${userToken}`,
                              'Content-Length': Buffer.byteLength(returnData)
                            }
                          }, (res) => {
                            let returnResp = '';
                            res.on('data', chunk => returnResp += chunk);
                            res.on('end', () => {
                              try {
                                const returnResult = JSON.parse(returnResp);
                                if (res.statusCode === 201) {
                                  console.log('✓ Return submitted successfully!');
                                  console.log('  - Return ID:', returnResult.returnId.slice(0, 8));
                                  console.log('  - Status:', returnResult.statusLabel);
                                  console.log('  - Message:', returnResult.message);
                                  console.log('\n✅✅✅ RETURN SUBMISSION TEST PASSED ✅✅✅');
                                } else {
                                  console.log('✗ Return submission failed:', returnResult);
                                }
                              } catch (e) {
                                console.error('✗ Failed to parse return response:', returnResp);
                              }
                            });
                          });
                          
                          returnReq.on('error', err => console.error('✗ Return error:', err.message));
                          returnReq.write(returnData);
                          returnReq.end();
                        } catch (e) {
                          console.error('✗ Failed to parse OTP response:', otpResp);
                        }
                      });
                    });
                    otpReq.on('error', err => console.error('✗ OTP error:', err.message));
                    otpReq.write(otpData);
                    otpReq.end();
                  } catch (e) {
                    console.error('✗ Failed to parse checkout response:', checkoutData);
                  }
                });
              });
              checkoutReq.on('error', err => console.error('✗ Checkout error:', err.message));
              checkoutReq.write(checkoutData);
              checkoutReq.end();
            }
          });
        });
      } else {
        console.error('✗ Signup failed:', signupResp);
      }
    } catch (e) {
      console.error('✗ Failed to parse signup response:', data);
    }
  });
});

signupReq.on('error', err => console.error('✗ Signup error:', err.message));
signupReq.write(signupData);
signupReq.end();
