# LearnPad Testing Checklist
**Refactoring Validation - New Build System**

Date: December 29, 2025  
Build: Production (learnpad.min.js 258.92 KB) + Development (learnpad.js 601.50 KB)

---

## 🎯 Testing Objective

Verify that the new build system (consolidated from 16 files → single bundle) maintains **100% feature compatibility** with the original implementation.

---

## 🌐 Access Application

**Local Server:** http://localhost:8080/index.html

**Quick Check:**
1. Open browser DevTools Console (F12)
2. Check for **no errors** on page load
3. Verify LearnPad button appears on screen

---

## ✅ Test Cases

### 1. **Initial Load & Console Check**
- [ ] Page loads without errors
- [ ] No console errors in DevTools
- [ ] LearnPad button (red pin icon) visible
- [ ] Can click LearnPad button to create board

**Expected:** All window APIs loaded correctly:
```javascript
// Run in Console to verify APIs exist:
console.log(window.LearnpadConstants);    // Should return object
console.log(window.LearnpadLabels);       // Should return object
console.log(window.LearnpadAuth);         // Should return object
console.log(window.LearnpadData);         // Should return object
```

---

### 2. **Drawing Tools** ✏️

#### Pen Tool
- [ ] Click Pen button in toolbar
- [ ] Draw several strokes on canvas
- [ ] Strokes have **opacity 1.0** (solid, not transparent)
- [ ] Strokes persist after releasing mouse

#### Highlight Tool
- [ ] Click Highlight button
- [ ] Draw strokes on canvas
- [ ] Strokes have **opacity 0.35** (semi-transparent yellow)
- [ ] No dark spots at stroke joints (full redraw working)
- [ ] Highlight doesn't affect background opacity

#### Eraser Tool
- [ ] Click Eraser button
- [ ] Erase pen strokes ✓
- [ ] Erase highlight strokes ✓
- [ ] **Does NOT erase text** ✓
- [ ] **Does NOT erase background** ✓
- [ ] Cursor changes to appropriate icon

---

### 3. **Shape Tools** 🔵⬜

#### Circle Tool
- [ ] Click Circle button
- [ ] Click and drag to draw circle
- [ ] Circle renders with correct size
- [ ] Circle has selected color and stroke width

#### Square Tool
- [ ] Click Square button
- [ ] Click and drag to draw rectangle
- [ ] Rectangle renders correctly
- [ ] Maintains selected color and stroke

---

### 4. **Content Tools** 📝🔗

#### Text Tool
- [ ] Click Text button
- [ ] Text placeholder appears at center: "ดับเบิลคลิกเพื่อแก้ไข" (Thai) or "Double-click to edit" (English)
- [ ] **Single-click text** → Shows blue border + context menu (Edit, Duplicate, Delete) + resize/rotation handles
- [ ] **Double-click text** → Opens editor textarea
- [ ] Type text and press Enter → Text updates
- [ ] **Drag text** → Can move within canvas bounds
- [ ] **Resize handles** → Change font size
- [ ] **Rotation handle** → Rotate text
- [ ] Context menu "Duplicate" → Creates copy
- [ ] Context menu "Delete" → Removes text

#### Link Tool
- [ ] Click Link button
- [ ] Link placeholder appears with SVG icon + "Double-click to edit"
- [ ] **Double-click link** → Opens modal with Display Name + URL fields
- [ ] Enter name and URL (e.g., "Google", "https://google.com")
- [ ] Click Save → Link updates with new text
- [ ] **Single-click link** → Shows context menu with "Open Link" button
- [ ] Click "Open Link" → Opens URL in new tab
- [ ] Link icon renders correctly (18px SVG)
- [ ] Can drag, resize, rotate like text

---

### 5. **UI Controls** 🎨

#### Color Picker
- [ ] Click rainbow button to open custom color picker modal
- [ ] Modal appears to right of rainbow button
- [ ] Click preset colors → Color changes immediately
- [ ] Drag on saturation/lightness picker → Color updates in real-time
- [ ] Drag hue slider → Base color changes
- [ ] Enter hex value → Color updates
- [ ] Click OK → Modal closes and saves color
- [ ] Preview box shows current color

#### Opacity Slider
- [ ] Drag opacity slider
- [ ] **Background transparency changes** ✓
- [ ] **Drawings remain solid (opacity 1.0)** ✓
- [ ] Except highlight (stays 0.35)
- [ ] Slider value displays correctly

#### Stroke Dropdown
- [ ] Click Stroke button
- [ ] Dropdown appears below button (not clipped)
- [ ] Shows values 1-20
- [ ] Click a value → Dropdown closes
- [ ] Stroke width updates for new drawings
- [ ] Icon shows correct position (16px left, 40px padding)

---

### 6. **State Management** ↩️🗑️

#### Undo Function
- [ ] Draw several shapes
- [ ] Click Undo button
- [ ] **Last shape disappears** ✓
- [ ] Click Undo again → Previous shape disappears
- [ ] Undo button disabled when no shapes remain

#### Redo Function
- [ ] After undo, click Redo button
- [ ] **Shape reappears** ✓
- [ ] Redo button disabled when no redo history

#### Clear Canvas
- [ ] Draw multiple shapes
- [ ] Click Clear button
- [ ] **All shapes removed from current page** ✓
- [ ] Background remains intact
- [ ] Can undo clear operation

---

### 7. **Data Persistence** 💾

#### Save to LocalStorage
- [ ] Draw shapes and text
- [ ] Changes auto-save during drawing
- [ ] **Refresh page** (F5)
- [ ] **All drawings persist after refresh** ✓

#### Save As / Export
- [ ] Click Save As button in toolbar
- [ ] Modal opens with file name input
- [ ] Select "Save to My Device" (local)
- [ ] Enter file name
- [ ] Click Save
- [ ] JSON file downloads successfully
- [ ] Success modal appears
- [ ] Last saved badge updates in header

#### Import File
- [ ] Click Import button
- [ ] File picker opens
- [ ] Select previously saved JSON file
- [ ] Boards and drawings restore correctly
- [ ] No errors in console

---

### 8. **Page Management** 📄

#### Add Page
- [ ] Open whiteboard modal
- [ ] Click "Add Page" button in header
- [ ] Enter page name
- [ ] Click Add
- [ ] **New page appears in dropdown** ✓
- [ ] **Previous page shapes preserved** ✓

#### Delete Page
- [ ] Click "Delete Page" button
- [ ] Confirmation modal appears
- [ ] Click Delete
- [ ] Page removed from list
- [ ] **Remaining pages' shapes intact** ✓

#### Switch Pages
- [ ] Open page dropdown in header
- [ ] Select different page
- [ ] **Page switches correctly** ✓
- [ ] **Each page shows its own drawings** ✓
- [ ] **No drawings lost when switching** ✓

#### Rename Page (Double-Click)
- [ ] Double-click page name in header dropdown button
- [ ] Inline editor appears
- [ ] Type new name
- [ ] Press Enter or click outside
- [ ] Name updates in header and dropdown

---

### 9. **TOC (Table of Contents)** 📑

- [ ] Click TOC button in toolbar
- [ ] TOC modal opens showing all boards
- [ ] Boards grouped by slide/page
- [ ] Page filter dropdown works (multi-select with checkboxes)
- [ ] "All Pages" checkbox toggles all pages
- [ ] Click board in list → Closes TOC and opens that board
- [ ] Close button works

---

### 10. **Language Switching** 🌐

#### Thai Language
- [ ] Click language dropdown in header
- [ ] Select "ไทย" (Thai)
- [ ] **All UI labels change to Thai** ✓
- [ ] Toolbar tooltips in Thai
- [ ] Modal buttons in Thai
- [ ] Text placeholder: "ดับเบิลคลิกเพื่อแก้ไข"

#### English Language
- [ ] Select "EN" (English)
- [ ] **All UI labels change to English** ✓
- [ ] Toolbar tooltips in English
- [ ] Modal buttons in English
- [ ] Text placeholder: "Double-click to edit"

#### Active Tool Persists
- [ ] Select a tool (e.g., Pen)
- [ ] Switch language
- [ ] **Tool icon remains visible** ✓
- [ ] **Toolbar doesn't lose active state** ✓

---

## 🔍 Critical Regression Checks

### Canvas Rendering
- [ ] Shapes don't disappear when switching pages
- [ ] Text frame size matches between single-click and double-click
- [ ] Eraser uses layer-based rendering (doesn't remove background)
- [ ] Highlight redraws full canvas (no alpha overlaps)

### Storage
- [ ] `storage.saveToLocalStorage()` called after drawing stops
- [ ] Inactive state reset to `{isActive: false}` on page load
- [ ] Multiple boards accessible after refresh (not just last one)

### UI Cleanup
- [ ] Context menu removed when switching pages
- [ ] Resize handles hidden when adding new page
- [ ] Blue border cleared on page navigation

### Build Integrity
- [ ] No missing functions or broken APIs
- [ ] All 16 original modules' functionality works
- [ ] No undefined errors in console
- [ ] File loading order correct (constants → labels → ... → init)

---

## 📊 Test Results

### Build Mode Tested
- [ ] Production bundle (`learnpad.min.js` - 258.92 KB)
- [ ] Development bundle (`learnpad.js` - 601.50 KB)
- [ ] Individual source files (Option B)

### Browser Testing
- [ ] Chrome (Windows)
- [ ] Firefox (Windows)
- [ ] Edge (Windows)
- [ ] Safari (Mac) - if available
- [ ] Mobile Safari (iPad) - if available

### Issues Found
*Document any bugs, errors, or regressions below:*

```
Issue #1: [Description]
Severity: [Critical/High/Medium/Low]
Steps to reproduce: 
Expected: 
Actual: 

Issue #2: ...
```

---

## ✅ Sign-Off

**Tested by:** _________________  
**Date:** December 29, 2025  
**Build verified:** ☑ Production ☑ Development  
**Overall result:** ☐ PASS ☐ FAIL (list issues above)

---

## 🚀 Next Steps After Testing

1. **If PASS:** Update ARCHITECTURE_GUIDE.md and mark refactoring complete
2. **If FAIL:** Document issues, fix bugs, rebuild, re-test
3. **Optional:** Deploy production bundle to staging environment
4. **Optional:** Run performance comparison (before/after metrics)

---

## 📝 Notes

- Original 16 files combined into single bundle
- Build system removes debug logs automatically in production
- Development mode preserves all logs for debugging
- File size reduced from 599.61 KB → 258.92 KB (56.8% smaller)
