# Board Name Display Feature

## Overview
แสดงชื่อ LearnPad (bookName) ในหัวข้อของ whiteboard ถัดจาก LearnPad ID badge พร้อมกับ:
- File icon (ไอคอนเอกสาร)
- Name truncation (ย่อชื่อถ้ายาวเกินไป)
- Tooltip (แสดงชื่อเต็มเมื่อ hover)
- Multi-language support (รองรับ Thai/English)

## Implementation Details

### 1. Data Source
**bookName** มาจาก postMessage ที่ส่งมาจาก parent window/WebView:

```javascript
window.addEventListener('message', (event) => {
    if (event.data?.type === 'userInfo') {
        const bookName = event.data.payload?.disclaimer?.bookName;
        // Saved to LearnpadAuth.state.bookName
    }
});
```

**การเข้าถึง:**
```javascript
const config = window.LearnpadAuth?.getConfig?.();
const bookName = config?.bookName;
```

### 2. UI Components

#### File Icon SVG (Document Icon)
```javascript
createFileIconSVG() {
    // Creates 12x12 document icon
    // Path: "M11.6001 8.4375V0.5625..."
    // Fill: #666 (gray)
    // Style: margin-right: 5px
}
```

#### Board Name Display
```html
<div class="learnpad-wb-board-name">
    <!-- LearnPad ID Badge -->
    <span>LearnPad ID : ABC123 [copy icon]</span>
    
    <!-- Board Name with File Icon -->
    <div>
        <svg>...</svg> <!-- File icon -->
        <span>ชื่อ LearnPad: </span> <!-- Label (Thai/English) -->
        <span title="Full Name">Truncated Name...</span> <!-- Name with tooltip -->
    </div>
</div>
```

### 3. Name Truncation Logic

**Responsive maxLen:**
```javascript
const maxLen = 55; // Default
const truncatedName = bookName.length > maxLen 
    ? bookName.slice(0, maxLen) + '...'
    : bookName;
```

**Tooltip:**
```javascript
nameSpan.title = bookName; // Shows full name on hover
nameSpan.textContent = truncatedName;
```

### 4. Multi-Language Support

**Labels (labels.js):**
```javascript
window.LearnpadLabels = {
    th: {
        boardNameLabel: 'ชื่อ LearnPad',
    },
    en: {
        boardNameLabel: 'LearnPad Name',
    }
};
```

**Usage:**
```javascript
label.textContent = this.labels.boardNameLabel + ': ';
```

### 5. Code Locations

**labels.js:**
- Line 93 (Thai): `boardNameLabel: 'ชื่อ LearnPad'`
- Line 288 (English): `boardNameLabel: 'LearnPad Name'`

**whiteboard.js:**
- Line 812-859: `populateBoardNameAndLearnPadId()` - Board name display logic
- Line 861-905: `createFileIconSVG()` - File icon SVG creation

**auth.js:**
- Line 106: Saves `bookName` from postMessage
- Line 490: Exposes via `getConfig().bookName`

## Testing Checklist

- [ ] bookName displays correctly when provided in postMessage
- [ ] File icon shows before label
- [ ] Label shows correct language (ชื่อ LearnPad / LearnPad Name)
- [ ] Long names are truncated with "..."
- [ ] Tooltip shows full name on hover
- [ ] No display if bookName not provided (graceful fallback)
- [ ] Works on all supported browsers/devices
- [ ] LearnPad ID badge shows before board name (if available)

## Build Info

**Latest Build:** January 9, 2026
- JS: 351.76 KB (?E24DD1BD)
- CSS: 21.95 KB (?C70E52E7)
- Compression: 59.1% smaller

## Example Screenshots

**Desktop (Full Name):**
```
LearnPad ID : ABC123 [copy]  📄 ชื่อ LearnPad: คณิตศาสตร์ พื้นฐาน ม.4
```

**Mobile (Truncated):**
```
LearnPad ID : ABC123 [copy]
📄 ชื่อ LearnPad: คณิตศาสตร์ พื...
```

**Tooltip (on hover):**
```
Full Name: คณิตศาสตร์ พื้นฐาน ม.4 - เนื้อหาการเรียนรู้ภาคเรียนที่ 1
```
