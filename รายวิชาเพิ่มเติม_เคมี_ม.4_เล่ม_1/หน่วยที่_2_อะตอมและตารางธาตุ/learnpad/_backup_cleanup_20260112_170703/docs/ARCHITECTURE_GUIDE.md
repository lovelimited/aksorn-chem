# LearnPad Architecture Quick Reference

> **Updated:** December 29, 2025  
> **Build System:** Single-bundle architecture with custom minification

---

## 📦 Build System & Deployment

### Directory Structure

```
smart-ppt/
├── learnpad/
│   ├── src/                      # Source files (organized)
│   │   ├── core/
│   │   │   ├── constants.js      # Configuration & constants
│   │   │   ├── labels.js         # i18n labels (Thai/English)
│   │   │   └── storage.js        # Data persistence
│   │   ├── services/
│   │   │   ├── auth.js           # Authentication & user data
│   │   │   ├── data.js           # Image/encryption services
│   │   │   ├── fileio.js         # Save/import operations
│   │   │   └── export.js         # Export manager
│   │   └── ui/
│   │       ├── board.js          # Board icon management
│   │       ├── whiteboard.js     # Canvas & drawing tools
│   │       ├── toc.js            # Table of contents modal
│   │       ├── saveimport.js     # Save/import modals
│   │       ├── ui.js             # Buttons & overlays
│   │       └── disclaimer.js     # Consent management
│   ├── dist/                     # Build outputs
│   │   ├── learnpad.min.js       # Production (260 KB, minified)
│   │   └── learnpad.js           # Development (608 KB, unminified)
│   ├── images/                   # Icons & assets
│   ├── learnpad.styles.css       # Main styles
│   └── learnpad-whiteboard.css   # Whiteboard-specific styles
├── build/
│   ├── build.js                  # Build script (Node.js)
│   └── README.md                 # Build documentation
└── index.html                    # Entry point
```

### Build Commands

```bash
# Production build (minified, 260 KB)
node build/build.js

# Development build (unminified, 608 KB, with logs)
node build/build.js --dev

# Watch mode (auto-rebuild on file changes)
node build/build.js --watch
```

### Build Configuration

**File Order (Critical):**
1. Core: constants.js → labels.js
2. Services: auth.js → data.js → storage.js → fileio.js → export.js
3. Tools: (placeholders for future modularization)
4. UI: board.js → whiteboard.js → toc.js → saveimport.js → ui.js → disclaimer.js
5. Init: init.js (orchestrator)

**Build Outputs:**
- **Production:** `learnpad/dist/learnpad.min.js` (260.64 KB, 56.8% compression)
- **Development:** `learnpad/dist/learnpad.js` (608.87 KB, readable, with console logs)

### Deployment Modes

**Development Mode (Current):**
```html
<link rel="stylesheet" href="learnpad/learnpad.styles.css">
<link rel="stylesheet" href="learnpad/learnpad-whiteboard.css">
<script src="learnpad/dist/learnpad.js"></script>
```

**Production Mode (Recommended):**
```html
<link rel="stylesheet" href="learnpad/learnpad.styles.css">
<link rel="stylesheet" href="learnpad/learnpad-whiteboard.css">
<script src="learnpad/dist/learnpad.min.js"></script>
```

---

## 📁 Module Overview (Updated)

```
┌─────────────────────────────────────────────────────────────┐
│                     LEARNPAD ARCHITECTURE                   │
│                  (copilot-instructions.md)                  │
└─────────────────────────────────────────────────────────────┘

┌──────────────────┐
│ Constants        │ → All config, magic numbers, messages
│ learnpad.        │   LOAD FIRST - No dependencies
│ constants.js     │
└──────────────────┘
        │
        ├─────────────────────────────────────────────┐
        │                                             │
        ▼                                             ▼
┌──────────────────┐                         ┌──────────────────┐
│ Storage          │                         │ Board Renderer   │
│ learnpad.        │ ← Data persistence      │ learnpad.        │
│ storage.js       │   LocalStorage          │ board.js         │
└──────────────────┘   Event emitter         └──────────────────┘
        │                                             │
        │                                             │
        ▼                                             ▼
┌──────────────────┐                         ┌──────────────────┐
│ UI Manager       │ → Buttons, menus        │ Whiteboard       │
│ learnpad.        │   Modals, overlays      │ learnpad.        │
│ ui.js            │                         │ whiteboard.js    │
└──────────────────┘                         └──────────────────┘
        │                                             │
        └─────────────────┬───────────────────────────┘
                          │
                          ▼
                  ┌──────────────────┐
                  │ Init/Bootstrap   │ ← Orchestrator
                  │ learnpad.        │   Observers
                  │ init.js          │   Lifecycle
                  └──────────────────┘
                          │
        ┌─────────────────┴─────────────────┐
        │                                   │
        ▼                                   ▼
┌──────────────────┐              ┌──────────────────┐
│ Export           │              │ Disclaimer       │
│ learnpad.        │              │ learnpad.        │
│ export.js        │              │ disclaimer.js    │
└──────────────────┘              └──────────────────┘
 (Future/Optional)                 (Future/Optional)
```

---

## 🎯 Responsibility Matrix

| Module | Responsible For | NOT Responsible For |
|--------|----------------|---------------------|
| **constants.js** | Configuration, constants, utility functions | Business logic, rendering |
| **storage.js** | Data CRUD, localStorage, events | UI, rendering, lifecycle |
| **board.js** | Board pins, drag-drop, positioning | UI controls, lifecycle, canvas |
| **ui.js** | Buttons, menus, modals, notifications | Board rendering, lifecycle |
| **init.js** | Bootstrap, observers, coordination | UI rendering, business logic |
| **whiteboard.js** | Canvas, drawing tools, history | Board management, UI controls |
| **export.js** | Export functionality (future) | Storage, rendering |
| **disclaimer.js** | Consent management (future) | Business logic, UI |

---

## 🔑 Key Design Rules

### 1. **New Architecture Always Wins**
If reference code (aksorn-tool) conflicts with architecture → follow architecture.  
Business behavior should match, implementation should not.

### 2. **Separation of Concerns (Strict)**
- ONE responsibility per module
- NO mixing UI + logic + lifecycle
- Constants NEVER in implementation files

### 3. **Business Logic Preservation**
- Preserve WHAT system does (behavior)
- NOT HOW React does it (patterns)
- User experience must be identical

### 4. **DOM Injection Safety**
- Use MutationObserver for changes
- Defensive null checks everywhere
- Never break smart-ppt core

### 5. **Event-Driven Communication**
- Modules communicate via events
- Loose coupling
- Event names in constants

---

## 🏗️ Adding New Features

### Adding a New UI Component
```javascript
// 1. Add CSS class to constants
// learnpad.constants.js
CSS_CLASSES: {
  MY_NEW_COMPONENT: 'learnpad-my-component'
}

// 2. Implement in ui.js
// learnpad.ui.js
createMyComponent() {
  const comp = document.createElement('div');
  comp.className = C.CSS_CLASSES.MY_NEW_COMPONENT;
  // ... implementation
  return comp;
}
```

### Adding a New Storage Operation
```javascript
// learnpad.storage.js
/**
 * My new operation
 * @param {string} id - Item ID
 */
myNewOperation(id) {
  // ... implementation
  this.saveToLocalStorage();
  this.notifyListeners('myEvent', data);
}
```

### Adding a New Constant
```javascript
// learnpad.constants.js
const LearnpadConstants = {
  // ... existing
  
  MY_NEW_CONFIG: {
    TIMEOUT: 5000,
    MAX_ITEMS: 100
  }
};
```

---

## 🐛 Debugging Guide

### Console Log Prefixes
```javascript
'[LearnPad Constants]'   - constants.js
'[LearnPad Storage]'     - storage.js
'[LearnPad Board]'       - board.js
'[LearnPad UI]'          - ui.js
'[LearnPad Init]'        - init.js
'[LearnPad Whiteboard]'  - whiteboard.js
'[LearnPad Export]'      - export.js
'[LearnPad Disclaimer]'  - disclaimer.js
```

### Common Issues

**Board not rendering?**
1. Check if slide index detected: `window.learnpad.currentSlideIndex`
2. Check if playerView exists: `document.querySelector('#playerView')`
3. Check console for `[LearnPad Board]` logs

**Storage not saving?**
1. Check localStorage quota: `window.learnpadStorage.getStats()`
2. Check console for quota errors
3. Verify data: `window.learnpadStorage.getAllBoards()`

**UI not appearing?**
1. Check if button created: `document.querySelector('.learnpad-button')`
2. Check load order in index.html
3. Verify constants loaded: `window.LearnpadConstants`

---

## 📊 API Reference (Quick)

### Constants
```javascript
// Access constants
C = window.LearnpadConstants;

// Common usage
C.SELECTORS.PLAYER_VIEW
C.STORAGE.WHITEBOARD_KEY
C.BOARD.DEFAULT_POSITION
C.EVENTS.OPEN_WHITEBOARD
C.MESSAGES.BOARD_CREATED
```

### Storage
```javascript
// Get instance
storage = window.learnpadStorage;

// Operations
storage.createBoard(pageKey, x, y, name);
storage.getBoardsByPage(pageKey);
storage.getBoardById(boardId);
storage.getAllBoards();
storage.removeBoard(boardId);
storage.exportData();
storage.getStats();
```

### Board Manager
```javascript
// Get instance (from init)
boardManager = window.learnpad.boardManager;

// Operations
boardManager.setCurrentPage(pageKey);
boardManager.createBoard(x, y, name);
boardManager.renderAllBoards();
boardManager.getActiveSlideContainer();
```

### Init/Bootstrap
```javascript
// Global instance
learnpad = window.learnpad;

// Operations
learnpad.initialize();
learnpad.getCurrentSlideIndex();
learnpad.exportData();
learnpad.getStats();
learnpad.destroy();
```

---

## 🧪 Testing Commands

### Browser Console
```javascript
// Check if loaded
window.LearnpadConstants !== undefined  // true
window.learnpadStorage !== undefined    // true
window.learnpad !== undefined           // true
window.learnpad.isInitialized           // true

// Get stats
window.learnpadStorage.getStats()
window.learnpad.getStats()

// Get current state
window.learnpad.currentSlideIndex
window.learnpad.boardManager.getCurrentPage()
window.learnpadStorage.getAllBoards()

// Trigger actions
window.learnpad.boardManager.createBoard(10, 10, 'Test Board')
window.learnpad.exportData()
```

---

## 📝 Code Style Guidelines

### Module Template
```javascript
(function(window) {
    'use strict';

    // Import constants
    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[Module Name] Constants not loaded!');
        return;
    }

    /**
     * Module Class
     * Description
     */
    class MyModule {
        constructor(dependencies) {
            // Validate dependencies
            if (!dependencies) {
                throw new Error('Dependencies required');
            }
            
            // Initialize state
            this.state = {};
        }

        // Public methods...
    }

    // Export to global
    window.MyModule = MyModule;

    console.log('[Module Name] Module loaded');

})(window);
```

### Naming Conventions
- Classes: `PascalCase` (LearnpadStorage)
- Functions: `camelCase` (createBoard)
- Constants: `UPPER_SNAKE_CASE` (BOARD_CREATED)
- Private vars: prefix `_` or just `camelCase`
- DOM IDs: `kebab-case` (learnpad-button)
- CSS classes: `kebab-case` (learnpad-popover-menu)

---

## 🔄 API Changes (Build System Migration)

### Merged Module APIs

**Before (Separate Files):**
```javascript
window.LearnpadImageDB     // Direct global
window.LearnpadEncryption  // Direct global
```

**After (Merged in LearnpadData):**
```javascript
window.LearnpadData.imageDB       // Nested property
window.LearnpadData.encryption    // Nested property
```

**Usage Pattern:**
```javascript
// CORRECT: Use optional chaining for safety
const imageDB = window.LearnpadData?.imageDB;
const encryption = window.LearnpadData?.encryption;

if (!imageDB || !encryption) {
    console.error('Data services not initialized');
    return;
}
```

### Provider Name Changes

**Before:**
```javascript
setLastExportProvider('gdrive');  // Old format
```

**After:**
```javascript
setLastExportProvider('google-drive');  // New format (matches badge keys)
```

### Global APIs Exposed

```javascript
window.LearnpadConstants     // Configuration & constants
window.LearnpadLabels        // i18n labels (th/en)
window.LearnpadAuth          // Authentication state
window.LearnpadData          // imageDB + encryption
window.LearnpadStorage       // Data persistence
window.LearnpadFileIO        // Save/import operations
window.LearnpadExportManager // Export coordinator
window.LearnpadBoardManager  // Board rendering
window.LearnpadWhiteboard    // Canvas & drawing
window.LearnpadTOC           // Table of contents
window.LearnpadSaveImport    // Save/import modals
window.LearnpadUI            // UI components
window.LearnpadDisclaimer    // Consent management
```

---

## 🧪 Testing & Validation

### Build Verification

```bash
# Check build outputs exist
Test-Path "learnpad\dist\learnpad.min.js"
Test-Path "learnpad\dist\learnpad.js"

# Check file sizes
(Get-Item "learnpad\dist\learnpad.min.js").Length / 1KB  # ~260 KB
(Get-Item "learnpad\dist\learnpad.js").Length / 1KB     # ~608 KB
```

### Manual Testing Checklist

See `TESTING_CHECKLIST.md` for comprehensive test cases.

**Critical Tests:**
- ✅ Board creation and rendering
- ✅ Drawing tools (Pen, Highlight, Eraser, Shapes)
- ✅ Text/Link editing with resize and rotation
- ✅ Undo/Redo functionality
- ✅ Page management (Add, Delete, Switch, Rename)
- ✅ Save/Import (Local, Google Drive, OneDrive)
- ✅ Language switching (Thai ↔ English)
- ✅ Responsive UI (desktop, tablet, mobile)

### Known Issues Fixed

1. **Drawings disappearing after refresh** → Added `saveToLocalStorage()` in `stopDrawing()`
2. **Eraser removing background** → Layer-based rendering with temp canvas
3. **Text frame size mismatch** → Manual height calculation instead of scrollHeight
4. **Page deletion losing shapes** → Use `clearCanvasDisplay()` not `clearCanvas()`
5. **Provider name mismatch** → Changed 'gdrive' → 'google-drive'
6. **Badge not updating after save** → Added event listener for 'learnpad:save:success'

---

## 🚀 Performance Considerations

### Bundle Size Optimization

- **Production bundle:** 260.64 KB (56.8% smaller than unminified)
- **No external dependencies:** Zero npm packages, pure vanilla JS
- **Custom minification:** Preserves comments, removes excessive whitespace
- **Lazy loading:** Assets loaded on-demand (images, SVG icons)

### Runtime Performance

- **Event delegation:** Single listeners on parent elements
- **Debounced operations:** Resize, scroll, input events
- **Canvas optimization:** Only redraw when needed, use temp canvas for layers
- **localStorage batching:** Save operations batched, not per-stroke

---

## 📚 Additional Resources

- **Build System:** See `build/README.md` for detailed build documentation
- **Testing:** See `TESTING_CHECKLIST.md` for manual test procedures
- **Business Logic:** See `.github/copilot-instructions.md` for implementation rules
- **LearnPad Features:** See `LEARNPAD_README.md` for user-facing documentation

---

**Last Updated:** December 29, 2025  
**Version:** 2.1 (Build System Migration Complete)

---

## 🔧 Configuration

### Enable/Disable Features
```javascript
// learnpad.constants.js
FEATURES: {
  ENABLE_EXPORT: false,      // Export functionality
  ENABLE_IMPORT: false,      // Import functionality
  ENABLE_DISCLAIMER: false,  // Consent management
  ENABLE_KEYBOARD_SHORTCUTS: true,
  ENABLE_TOUCH_SUPPORT: true
}
```

### Adjust Timing
```javascript
// learnpad.constants.js
TIMING: {
  PLAYER_READY_CHECK_INTERVAL: 200,
  PLAYER_READY_MAX_ATTEMPTS: 50,
  SLIDE_CHANGE_CHECK_INTERVAL: 500
}
```

### Adjust UI
```javascript
// learnpad.constants.js
UI: {
  MENU_WIDTH: 180,
  MENU_GAP: 8,
  NOTIFICATION_DURATION: 3000
}
```

---

## ✅ Pre-Commit Checklist

Before committing changes:

- [ ] No magic numbers (use constants)
- [ ] No duplicate selectors
- [ ] Console logs have module prefix
- [ ] Error handling in place
- [ ] JSDoc comments added
- [ ] Feature tested manually
- [ ] No React patterns in vanilla JS
- [ ] Follows separation of concerns
- [ ] Constants updated if needed
- [ ] index.html script order correct

---

## 📚 Related Files

- **Architecture:** `.github/copilot-instructions.md`
- **Summary:** `REFACTORING_SUMMARY.md`
- **Styles:** `data/learnpad-styles.css`
- **Reference:** `aksorn-tool/frontend/aksorn-render-web/src/components/aksornWhiteboard/`

---

## 🎓 Learning Resources

### Understanding the Architecture
1. Read copilot-instructions.md first
2. Review this quick reference
3. Check REFACTORING_SUMMARY.md for details
4. Trace code flow: constants → storage → board → ui → init

### Key Concepts
- **Separation of Concerns:** Each module has ONE job
- **Event-Driven:** Loose coupling via custom events
- **Defensive Coding:** Always check for null/undefined
- **Offline-First:** localStorage as primary storage
- **Progressive Enhancement:** Features can be disabled

---

**Version:** 1.0.0  
**Last Updated:** December 24, 2025  
**Status:** Production Ready ✅
