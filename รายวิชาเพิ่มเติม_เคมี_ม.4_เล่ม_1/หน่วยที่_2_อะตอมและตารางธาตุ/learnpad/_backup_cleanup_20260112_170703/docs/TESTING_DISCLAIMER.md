# 🧪 Disclaimer System Testing Guide

## Overview
วิธีทดสอบระบบ Disclaimer โดยไม่ต้องมี iframe จริง ใช้ Mock Server และ Simulator

---

## 🎯 Test Scenarios

### Scenario 1: First Time User (Show Modal)
**Expected:** Modal แสดงขึ้นเมื่อสร้าง board ครั้งแรก

### Scenario 2: Accept Disclaimer (Save Consent)
**Expected:** กด checkbox → submit → modal ปิด → สร้าง board สำเร็จ

### Scenario 3: Refresh Page (No Modal)
**Expected:** Refresh browser → สร้าง board ใหม่ → ไม่แสดง modal (ใช้ localStorage)

### Scenario 4: Clear Consent (Show Modal Again)
**Expected:** Clear localStorage → สร้าง board → แสดง modal อีกครั้ง

### Scenario 5: Expired Consent (14 Days)
**Expected:** หลัง 14 วัน → แสดง modal อีกครั้ง

### Scenario 6: Different User (Show Modal)
**Expected:** เปลี่ยน userId → แสดง modal อีกครั้ง

---

## 🚀 Testing Steps

### Method 1: Using iframe-simulator.html (Recommended)

1. **Start Mock Server:**
   ```
   Open: learnpad/test-disclaimer-mock.html
   ```
   - Mock server จะ intercept fetch requests
   - สามารถสลับ mode: "Need Consent" ↔ "Has Consent"

2. **Open Simulator:**
   ```
   Open: iframe-simulator.html (in another tab/window)
   ```

3. **Send User Info with Disclaimer:**
   - Click: "📤 Send User Info (With Disclaimer)"
   - Check console: Should see postMessage sent

4. **Test Disclaimer Flow:**
   - In Smart-PPT iframe → Click LearnPad button
   - Click on slide to create board
   - **Expected Results:**
     - 🔴 Mode "Need Consent" → Modal shows
     - ✅ Mode "Has Consent" → No modal

5. **Test Accept Flow:**
   - Set mode: "Need Consent"
   - Create board → Modal shows
   - Check box → Click "ยืนยัน"
   - **Expected:**
     - Modal closes
     - Board created
     - Console log: "Consent saved"

6. **Test localStorage Persistence:**
   - Refresh Smart-PPT iframe
   - Create another board
   - **Expected:** No modal (uses localStorage)

7. **Test Clear Consent:**
   - Click "🗑️ Clear Mock Data"
   - Create board
   - **Expected:** Modal shows again

---

### Method 2: Standalone Testing (No iframe)

1. **Open index.html directly:**
   ```
   Open: index.html (not in iframe)
   ```

2. **Inject User Info via Console:**
   ```javascript
   // Simulate postMessage from WebView
   window.postMessage({
       type: 'userInfo',
       payload: {
           userId: 'test-user-123',
           email: 'test@example.com',
           firstName: 'Test',
           lastName: 'User',
           disclaimer: {
               id: 'consent-001',
               serviceUrl: 'https://mock-api.example.com',
               clientId: 'test-client',
               apiKey: 'test-api-key',
               consentType: 'copyrightAgreement',
               bookName: 'Test Book'
           },
           learnPad: {
               google: { enabled: true },
               microsoft: { enabled: true }
           }
       }
   }, '*');
   ```

3. **Mock Disclaimer API:**
   - Open: `learnpad/test-disclaimer-mock.html` in same origin
   - Mock server intercepts fetch()

4. **Create Board:**
   - Click LearnPad button
   - Click on slide
   - Modal should appear

---

## 🔍 Debugging Tools

### Check Console Logs:
```javascript
// Check disclaimer config
LearnpadAuth.getDisclaimerConfig()
// Returns: { consentId, clientId, consentType, serviceUrl, apiKey, bookName }

// Check localStorage consent
learnpadStorage.getDisclaimerConsent()
// Returns: { consentId, userId, timestamp, recheckDays } or null

// Check if has valid consent
learnpadStorage.hasDisclaimerConsent()
// Returns: true/false

// Manually clear consent
learnpadStorage.clearDisclaimerConsent()
```

### Check localStorage:
```javascript
// View consent data
localStorage.getItem('learnpad_disclaimer_consent')

// Clear consent
localStorage.removeItem('learnpad_disclaimer_consent')
```

### Mock API Response:
```javascript
// Force "need consent" response
mockMode = 'needConsent';

// Force "has consent" response
mockMode = 'hasConsent';
```

---

## ✅ Expected Behaviors

### 1. First Time (No localStorage)
- ✅ API called: GET /api/disclaimer/user-consent
- ✅ Response status !== 0
- ✅ Modal shows with Thai message
- ✅ Checkbox unchecked by default
- ✅ Submit button disabled

### 2. User Accepts
- ✅ Check box → Submit button enabled
- ✅ Click submit → Loading state
- ✅ API called: POST /api/disclaimer/user-consent
- ✅ Response status === 0
- ✅ Save to localStorage
- ✅ Modal closes
- ✅ Board created

### 3. Second Time (Has localStorage)
- ✅ No API call (uses localStorage)
- ✅ No modal
- ✅ Board created immediately

### 4. After 14 Days
- ✅ localStorage expired
- ✅ API called again
- ✅ Modal shows if needed

### 5. Different User
- ✅ userId mismatch
- ✅ Clear old consent
- ✅ API called
- ✅ Modal shows

---

## 🐛 Common Issues

### Issue 1: Modal Not Showing
**Check:**
- Console errors?
- Mock server active?
- User info sent with disclaimer config?
- `LearnpadAuth.getDisclaimerConfig()` returns data?

**Fix:**
```javascript
// Verify config
console.log(LearnpadAuth.getDisclaimerConfig());
// Should have: consentType, serviceUrl, apiKey
```

### Issue 2: Modal Shows Every Time
**Check:**
- localStorage consent saved?
- userId matches?
- Consent not expired?

**Fix:**
```javascript
// Check localStorage
console.log(learnpadStorage.getDisclaimerConsent());
// Should return object, not null
```

### Issue 3: API Not Called
**Check:**
- Mock server loaded?
- fetch() intercepted?
- URL matches mock pattern?

**Fix:**
```javascript
// Check if fetch is intercepted
console.log(window.fetch.toString());
// Should see custom wrapper
```

---

## 📊 Test Checklist

- [ ] Test 1: First time → Modal shows
- [ ] Test 2: Accept → Consent saved
- [ ] Test 3: Refresh → No modal
- [ ] Test 4: Clear consent → Modal shows
- [ ] Test 5: Language switch → Works
- [ ] Test 6: Close modal → Can retry later
- [ ] Test 7: Different user → New consent required
- [ ] Test 8: No disclaimer config → No modal (allow board)
- [ ] Test 9: API error → No modal (allow board)
- [ ] Test 10: Expired consent (14 days) → Modal shows

---

## 🎨 UI Testing

### Modal Appearance:
- ✅ Warning icon (orange circle)
- ✅ Title and description
- ✅ Custom checkbox (red when checked)
- ✅ Submit button (gray → red when enabled)
- ✅ Language selector (top right)
- ✅ Cannot close by clicking backdrop
- ✅ Renders in fullscreen element if exists

### Modal Behavior:
- ✅ Check box → Submit enabled
- ✅ Uncheck → Submit disabled
- ✅ Submit → Loading state
- ✅ Success → Modal closes
- ✅ Error → Alert message
- ✅ Language switch → Content updates

---

## 🔗 Related Files

- `services/disclaimer.js` - API service
- `ui/disclaimer-modal.js` - Modal UI
- `ui/board.js` - Board creation check
- `core/storage.js` - Consent management
- `services/auth.js` - Config from postMessage
- `iframe-simulator.html` - Testing tool
- `learnpad/test-disclaimer-mock.html` - Mock server

---

## 📝 Notes

1. **Mock API URL:** Must match exactly `https://mock-api.example.com`
2. **API Key Header:** `x-api-key: mock-api-key-xyz789`
3. **Consent Expiry:** 14 days default (configurable via API)
4. **userId Validation:** Automatically clears consent if user changes
5. **Fallback:** If disclaimer system unavailable, board creation proceeds normally

---

## 🎯 Quick Test Command

```javascript
// Quick test in console:
(async () => {
    // 1. Send user info
    window.postMessage({
        type: 'userInfo',
        payload: {
            userId: 'test-123',
            disclaimer: {
                id: 'consent-001',
                serviceUrl: 'https://mock-api.example.com',
                clientId: 'test',
                apiKey: 'test',
                consentType: 'copyrightAgreement'
            }
        }
    }, '*');
    
    // 2. Wait for config
    await new Promise(r => setTimeout(r, 500));
    
    // 3. Check config
    console.log('Config:', LearnpadAuth.getDisclaimerConfig());
    
    // 4. Check consent
    console.log('Has consent:', learnpadStorage.hasDisclaimerConsent());
    
    // 5. Try create board (will show modal if needed)
    console.log('Ready to test - click on slide to create board');
})();
```
