const http = require('http');

// Test 1: Signup
console.log('Test 1: Signing up...');
const timestamp = Date.now();
const signupData = JSON.stringify({
  name: 'Test User',
  email: `testuser${timestamp}@nemo.com`,
  password: 'TestPass123',
  aadhaarId: `TEST-AADHAAR-${timestamp}`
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
      console.log('Signup response:', JSON.stringify(signupResp, null, 2));
      
      if (signupResp.token && signupResp.user) {
        const token = signupResp.token;
        
        // Test 2: Get products
        console.log('\nTest 2: Fetching products...');
        http.get('http://localhost:5000/api/products', (res) => {
          let prodData = '';
          res.on('data', chunk => prodData += chunk);
          res.on('end', () => {
            try {
              const products = JSON.parse(prodData);
              console.log(`Products fetched: ${products.length} items`);
              
              if (products.length > 0) {
                const firstProduct = products[0];
                console.log('First product:', { _id: firstProduct._id, title: firstProduct.title, price: firstProduct.price });
                
                // Test 3: Checkout
                console.log('\nTest 3: Attempting checkout...');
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
                    'Authorization': `Bearer ${token}`,
                    'Content-Length': Buffer.byteLength(checkoutData)
                  }
                }, (res) => {
                  let checkoutRespData = '';
                  res.on('data', chunk => checkoutRespData += chunk);
                  res.on('end', () => {
                    try {
                      const checkoutResp = JSON.parse(checkoutRespData);
                      if (checkoutResp._id || checkoutResp.orderId) {
                        console.log('✓ Checkout SUCCESS - Order created:', {
                          orderId: checkoutResp.orderId || checkoutResp._id,
                          totalAmount: checkoutResp.totalAmount,
                          productsCount: checkoutResp.products ? checkoutResp.products.length : 0
                        });
                        console.log('\n✓✓✓ END-TO-END TEST PASSED ✓✓✓');
                      } else {
                        console.log('Checkout response:', checkoutResp);
                      }
                    } catch (e) {
                      console.error('Failed to parse checkout response:', checkoutRespData);
                    }
                  });
                });
                checkoutReq.on('error', err => console.error('Checkout error:', err.message));
                checkoutReq.write(checkoutData);
                checkoutReq.end();
              }
            } catch (e) {
              console.error('Failed to parse products response:', prodData);
            }
          });
        });
      }
    } catch (e) {
      console.error('Failed to parse signup response:', data);
    }
  });
});

signupReq.on('error', err => console.error('Signup error:', err.message));
signupReq.write(signupData);
signupReq.end();
