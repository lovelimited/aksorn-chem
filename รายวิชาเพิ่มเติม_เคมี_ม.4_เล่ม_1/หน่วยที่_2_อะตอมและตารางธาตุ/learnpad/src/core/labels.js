/**
 * LearnPad Whiteboard Labels (i18n)
 * Centralized label management for Thai and English languages
 * 
 * Usage:
 * - Import this file before learnpad.whiteboard.js
 * - Access via window.LearnpadLabels
 * - Switch language: whiteboard.setLanguage('th') or whiteboard.setLanguage('en')
 */

(function(window) {
    'use strict';

    const LABELS = {
        th: {
            // Loading
            loadingLearnpad: 'Loading...',
            
            // Header
            addPage: 'เพิ่มหน้า',
            deletePage: 'ลบหน้า',
            close: 'ปิด',
            
            // Page dropdown
            page: 'หน้า',
            
            // Modals
            addPageTitle: 'เพิ่มหน้า',
            deletePageTitle: 'ลบหน้า',
            renamePageTitle: 'เปลี่ยนชื่อหน้า',
            nameLabel: 'ชื่อ',
            namePlaceholder: 'ระบุชื่อ',
            selectColor: 'เลือกสี',
            recommendedColors: 'สีที่แนะนำ',
            cancel: 'ยกเลิก',
            add: 'เพิ่ม',
            delete: 'ลบ',
            save: 'บันทึก',
            saveAs: 'บันทึกเป็น',
            confirmDeletePage: 'คุณต้องการลบหน้า <strong style="color: #E63946;">"{pageName}"</strong> หรือไม่?',
            deletePageConfirmation: 'คุณต้องการลบหน้านี้หรือไม่?',
            deletePageWarning: 'การลบหน้าจะลบข้อมูลทั้งหมดในหน้านี้อย่างถาวร',
            
            // Toolbar
            pen: 'ปากกา',
            eraser: 'ยางลบ',
            highlight: 'ไฮไลท์',
            circle: 'วงกลม',
            square: 'สี่เหลี่ยม',
            text: 'ข้อความ',
            link: 'ลิงก์',
            image: 'รูปภาพ',
            clear: 'ล้าง',
            undo: 'ย้อนกลับ',
            redo: 'ทำซ้ำ',
            cursor: 'เคอร์เซอร์',
            
            // Color picker
            color: 'สี',
            openColorPicker: 'เปิดตัวเลือกสี',
            opacity: 'โปร่งใส',
            stroke: 'Stroke',
            
            // Text tool
            doubleClickToEdit: 'Double-click to edit',
            edit: 'แก้ไข',
            duplicate: 'ทำซ้ำ',
            
            // Link tool
            linkTitle: 'ชื่อที่แสดง',
            linkUrl: 'ลิงก์ (URL)',
            linkTitlePlaceholder: 'ระบุชื่อที่แสดง',
            linkUrlPlaceholder: 'https://example.com',
            enterLinkDetails: 'กรอกข้อมูลลิงก์',
            save: 'บันทึก',
            errorTitleRequired: 'กรุณากรอกชื่อที่แสดง',
            errorUrlRequired: 'กรุณากรอก URL',
            errorUrlInvalid: 'URL ไม่ถูกต้อง',
            
            // Video tool
            video: 'วิดีโอ',
            videoUrl: 'ลิงก์ (URL)',
            videoUrlPlaceholder: 'https://example.com',
            enterVideoDetails: 'กรอกข้อมูลวิดีโอ',
            errorVideoUrlRequired: 'กรุณากรอกลิงก์วิดีโอ',
            errorVideoUrlInvalid: 'รองรับเฉพาะ YouTube และ Vimeo เท่านั้น',
            openVideo: 'เปิดวิดีโอ',
            pasteVideoLink: 'วาง YouTube link แล้วกด Enter',
            
            // Language
            language: 'ภาษา',
            thai: 'ไทย',
            english: 'อังกฤษ',
            
            // Board info
            boardNameLabel: 'ชื่อ LearnPad',
            
            // Menu items
            createLearnpad: 'สร้าง LearnPad',
            importLearnpad: 'นำเข้า LearnPad',
            tocLearnpad: 'สารบัญ LearnPad',
            addSlide: 'เพิ่มหน้า',
            
            // Create LearnPad Modal
            createLearnpadTitle: 'สร้าง LearnPad ใหม่',
            learnpadName: 'ชื่อ LearnPad',
            learnpadNamePlaceholder: 'ระบุชื่อ LearnPad',
            close: 'ปิด',
            create: 'สร้าง',
            errorNameRequired: 'กรุณากรอกชื่อ',
            errorMaxLength: 'กรอกได้สูงสุด 255 ตัวอักษร',
            createFailed: 'ไม่สามารถสร้าง LearnPad ได้',
            boardCreatedSuccess: 'สร้าง LearnPad สำเร็จ!',
            
            // Save channels
            lastSavedTo: 'บันทึกล่าสุด',
            localDevice: 'อุปกรณ์ของฉัน',
            googleDrive: 'Google Drive',
            oneDrive: 'OneDrive',
            
            // TOC (Table of Contents)
            tocTitle: 'LearnPad ทั้งหมด',
            searchPlaceholder: 'ค้นหาจากชื่อ LearnPad/ชื่อหน้า',
            emptyState: 'ยังไม่มี LearnPad',
            noResults: 'ไม่พบผลลัพธ์',
            slide: 'หน้า',
            pages: 'หน้า',
            ungrouped: 'ไม่ระบุหน้า',
            items: 'รายการ',
            expand: 'ขยาย',
            minimize: 'ย่อ',
            deleteConfirmTitle: 'ยืนยันลบ LearnPad ที่เลือก',
            deleteConfirmation: 'หากกดยืนยัน ระบบจะทำการลบข้อมูล LearnPad ที่เลือกออกจากรายการ LearnPad ทั้งหมด',
            allPages: 'ทั้งหมด',
            selectPage: 'เลือกหน้า',
            pagesSelected: 'หน้าที่เลือก',
            cancel: 'ยกเลิก',
            delete: 'ลบ',
            
            // Messages
            pageAdded: 'เพิ่มหน้าแล้ว',
            pageDeleted: 'ลบหน้าแล้ว',
            cannotDeleteLastPage: 'ไม่สามารถลบหน้าสุดท้ายได้',
            maxPagesReached: 'ถึงจำนวนหน้าสูงสุดแล้ว ({0} หน้า)', // {0} = MAX_PAGES_PER_BOARD
            
            // Save/Export
            saveTitle: 'บันทึก LearnPad',
            saveAsTitle: 'บันทึกไฟล์',
            saveToLocal: 'อุปกรณ์ของฉัน',
            saveToGoogleDrive: 'Google Drive',
            saveToOneDrive: 'OneDrive',
            saveLocation: 'ช่องทางการบันทึกไฟล์',
            selectSaveLocation: 'เลือกช่องทางการบันทึกไฟล์',
            googleDrive: 'Google Drive',
            oneDrive: 'OneDrive',
            fileName: 'ชื่อไฟล์',
            fileNamePlaceholder: 'ระบุชื่อไฟล์',
            login: 'เข้าสู่ระบบ',
            logout: 'ออกจากระบบ',
            switchAccount: 'เลือกบัญชีอื่น',
            switchAccountOther: 'เลือกบัญชีอื่น',
            saving: 'กำลังบันทึก...',
            saveSuccess: 'บันทึกสำเร็จ',
            saveFailed: 'บันทึกล้มเหลว',
            saveSuccessTitle: 'บันทึก LearnPad เสร็จสิ้น!',
            saveSuccessMessage: 'ระบบได้ทำการบันทึกข้อมูล LearnPad เสร็จสิ้น',
            downloadSuccess: 'ดาวน์โหลด LearnPad สำเร็จ',
            
            // Import
            importTitle: 'นำเข้า LearnPad',
            importFile: 'นำเข้าไฟล์',
            selectImportChannel: 'เลือกช่องทางในการนำเข้าไฟล์ LearnPad',
            importFromDevice: 'นำเข้าจากอุปกรณ์ของฉัน',
            importFromLocal: 'นำเข้า LearnPad จากอุปกรณ์ของฉัน',
            importFromCloud: 'นำเข้าจาก',
            importFromGoogleDrive: 'นำเข้า LearnPad จาก Google Drive',
            importFromOneDrive: 'นำเข้า LearnPad จาก OneDrive',
            importFrom: 'นำเข้า LearnPad จาก',
            selectFile: 'เลือกไฟล์จากเครื่องของคุณ',
            comingSoon: 'เร็วๆ นี้',
            importing: 'กำลังนำเข้า...',
            importSuccess: 'นำเข้าสำเร็จ',
            importFailed: 'นำเข้าล้มเหลว',
            noFilesFound: 'ไม่พบไฟล์',
            selectJsonFile: 'เลือกไฟล์ JSON',
            loading: 'กำลังโหลด…',
            connectGoogleDrive: 'เชื่อมต่อ Google Drive',
            connectOneDrive: 'เชื่อมต่อ OneDrive',
            pleaseLogin: 'กรุณาเข้าสู่ระบบ',
            selectBoardsToImport: 'เลือก LearnPad ที่ต้องการนำเข้า',
            foundBoards: 'พบ',
            boards: 'LearnPad',
            selectAll: 'เลือกทั้งหมด',
            deselectAll: 'ยกเลิกทั้งหมด',
            importAll: 'นำเข้า LearnPad ทั้งหมด',
            importSelected: 'นำเข้า',
            ok: 'ตกลง',
            importSuccessTitle: 'นำเข้า LearnPad ที่เลือกเสร็จสิ้น',
            importSuccessMessage: 'ระบบได้ทำการนำเข้า LearnPad ที่เลือกเสร็จสิ้น<br>สามารถตรวจสอบรายการ LearnPad ทั้งหมด<br>ได้ที่เมนูสารบัญ LearnPad',            noBoardsToImport: 'ไม่มี LearnPad ให้นำเข้า',
            
            // Import - File selection modal
            selectFileTitle: 'เลือกไฟล์',
            fileSelectGoogleDrive: 'เลือกไฟล์ JSON จาก Google Drive',
            fileSelectOneDrive: 'เลือกไฟล์จาก JSON OneDrive',
            fileName: 'ชื่อไฟล์',
            fileSize: 'ขนาด',
            lastModified: 'แก้ไขล่าสุด',
            selectFileButton: 'เลือก',
            cancelButton: 'ยกเลิก',
            noJsonFiles: 'ไม่พบไฟล์ JSON',
            noJsonFilesDesc: 'ไม่พบไฟล์ LearnPad (*.json) ในบัญชีของคุณ',
            loadFilesFailed: 'โหลดรายการไฟล์ล้มเหลว',
            downloadFileFailed: 'ดาวน์โหลดไฟล์ล้มเหลว',
            pleaseSelectFile: 'กรุณาเลือกไฟล์',
            loadingFiles: 'กำลังโหลดไฟล์…',
            
            // Progress
            preparing: 'กำลังเตรียมข้อมูล...',
            uploading: 'กำลังอัปโหลด...',
            downloading: 'กำลังดาวน์โหลด...',
            processing: 'กำลังประมวลผล...',
            encrypting: 'กำลังเข้ารหัส...',
            decrypting: 'กำลังถอดรหัส...',
            creatingFile: 'กำลังสร้างไฟล์...',
            uploadingToGoogleDrive: 'กำลังอัปโหลดไปยัง Google Drive...',
            uploadingToOneDrive: 'กำลังอัปโหลดไปยัง OneDrive...',
            savingData: 'กำลังบันทึกข้อมูล...',
            savingLearnpad: 'กำลังบันทึก LearnPad',
            saving: 'กำลังบันทึก...',
            checkingData: 'กำลังตรวจสอบข้อมูล...',
            convertingData: 'กำลังแปลงข้อมูล LearnPad...',
            summingData: 'กำลังสรุปข้อมูล...',
            startingUpload: 'กำลังเริ่มอัปโหลด...',
            processingData: 'กำลังจัดการข้อมูล...',
            downloadingFile: 'กำลังดาวน์โหลดไฟล์...',
            
            // Errors
            errorNoBoards: 'ไม่มี LearnPad ให้บันทึก',
            errorInvalidFile: 'ไฟล์ไม่ถูกต้อง',
            errorTokenExpired: 'Token หมดอายุ กรุณาเข้าสู่ระบบใหม่',
            errorNetworkFailed: 'เชื่อมต่อเครือข่ายล้มเหลว',
            errorLoginGoogleDrive: 'กรุณาเข้าสู่ระบบ Google Drive ก่อน',
            errorLoginOneDrive: 'กรุณาเข้าสู่ระบบ OneDrive ก่อน',
            saveStorageNotice: 'การบันทึก LearnPad ลงใน Google Drive หรือ OneDrive จะใช้พื้นที่จัดเก็บของบัญชีของท่าน',
            loginPrompt: 'กรุณาเข้าสู่ระบบ',
            loginButton: 'เข้าสู่ระบบ',
            importErrorInvalidFile: 'Import ล้มเหลว: เนื่องจากไฟล์ไม่ถูกต้องหรือไฟล์เสียหาย',
            importErrorDecryption: 'Import ล้มเหลว: ไม่สามารถถอดรหัสไฟล์ได้',
            importErrorValidation: 'Import ล้มเหลว: เนื่องจากมีการตรวจสอบว่าไม่ถูกต้องหรือไฟล์เสียหาย',
            importErrorQuotaExceeded: 'ไม่สามารถนำเข้า LearnPad ได้\n\nเนื่องจากข้อมูลมีขนาดเกินขีดจำกัดของพื้นที่จัดเก็บที่เบราว์เซอร์/แอปรองรับ\n\nกรุณาเคลียร์พื้นที่ของท่านแล้วนำเข้าใหม่อีกครั้ง',
            
            // Complaint/Warning modal
            copySuccess: 'คัดลอกสำเร็จ',
            copyFailed: 'คัดลอกไม่สำเร็จ',
        },
        
        en: {
            // Header
            addPage: 'Add Page',
            deletePage: 'Delete Page',
            close: 'Close',
            
            // Page dropdown
            page: 'Page',
            
            // Modals
            addPageTitle: 'Add Page',
            deletePageTitle: 'Delete Page',
            renamePageTitle: 'Rename Page',
            nameLabel: 'Name',
            namePlaceholder: 'Enter name',
            selectColor: 'Select Color',
            recommendedColors: 'Recommended Colors',
            cancel: 'Cancel',
            add: 'Add',
            delete: 'Delete',
            save: 'Save',
            saveAs: 'Save As',
            confirmDeletePage: 'Do you want to delete page <strong style="color: #E63946;">"{pageName}"</strong>?',
            deletePageConfirmation: 'Do you want to delete this page?',
            deletePageWarning: 'Deleting this page will permanently remove all data.',
            
            // Toolbar
            pen: 'Pen',
            eraser: 'Eraser',
            highlight: 'Highlight',
            circle: 'Circle',
            square: 'Square',
            text: 'Text',
            link: 'Link',
            image: 'Image',
            clear: 'Clear',
            undo: 'Undo',
            redo: 'Redo',
            cursor: 'Cursor',
            
            // Color picker
            color: 'Color',
            openColorPicker: 'Open color picker',
            opacity: 'Opacity',
            stroke: 'Stroke',
            
            // Text tool
            doubleClickToEdit: 'Double-click to edit',
            edit: 'Edit',
            duplicate: 'Duplicate',
            
            // Link tool
            linkTitle: 'Display Name',
            linkUrl: 'Link (URL)',
            linkTitlePlaceholder: 'Enter display name',
            linkUrlPlaceholder: 'https://example.com',
            enterLinkDetails: 'Enter Link Details',
            save: 'Save',
            errorTitleRequired: 'Please enter display name',
            errorUrlRequired: 'Please enter URL',
            errorUrlInvalid: 'Invalid URL',
            
            // Video tool
            video: 'Video',
            videoUrl: 'Video URL (YouTube/Vimeo)',
            videoUrlPlaceholder: 'https://example.com',
            enterVideoDetails: 'Enter Video Details',
            errorVideoUrlRequired: 'Please enter video URL',
            errorVideoUrlInvalid: 'Only YouTube and Vimeo are supported',
            openVideo: 'Open Video',
            pasteVideoLink: 'Paste the youtube link, then enter',
            
            // Language
            language: 'Language',
            thai: 'Thai',
            english: 'English',
            
            // Board info
            boardNameLabel: 'LearnPad Name',
            
            // Menu items
            createLearnpad: 'Create LearnPad',
            importLearnpad: 'Import LearnPad',
            tocLearnpad: 'LearnPad Contents',
            addSlide: 'Add Slide',
            
            // Create LearnPad Modal
            createLearnpadTitle: 'Create New LearnPad',
            learnpadName: 'LearnPad Name',
            learnpadNamePlaceholder: 'Enter LearnPad name',
            close: 'Close',
            create: 'Create',
            errorNameRequired: 'Please enter a name',
            errorMaxLength: 'Maximum 255 characters',
            createFailed: 'Failed to create LearnPad',
            boardCreatedSuccess: 'LearnPad Created Successfully!',
            
            // Save channels
            lastSavedTo: 'Last saved to',
            localDevice: 'My Device',
            googleDrive: 'Google Drive',
            oneDrive: 'OneDrive',
                        // TOC (Table of Contents)
            tocTitle: 'LearnPad Contents',
            searchPlaceholder: 'Search LearnPad...',
            emptyState: 'No LearnPad boards yet',
            noResults: 'No results found',
            slide: 'Page',
            pages: 'pages',
            ungrouped: 'Ungrouped',
            items: 'items',
            expand: 'Expand',
            minimize: 'Minimize',
            deleteConfirmTitle: 'Confirm Delete Selected LearnPad',
            deleteConfirmation: 'If you confirm, the system will delete the selected LearnPad from all LearnPad lists.',
            allPages: 'All Pages',
            selectPage: 'Select Page',
            pagesSelected: 'Pages Selected',
            cancel: 'Cancel',
            delete: 'Delete',
            
            // Messages
            pageAdded: 'Page added',
            pageDeleted: 'Page deleted',
            cannotDeleteLastPage: 'Cannot delete the last page',
            maxPagesReached: 'Maximum pages reached ({0} pages)', // {0} = MAX_PAGES_PER_BOARD
            
            // Save/Export
            saveTitle: 'Save LearnPad',
            saveAsTitle: 'Save As',
            saveToLocal: 'My Device',
            saveToGoogleDrive: 'Google Drive',
            saveToOneDrive: 'OneDrive',
            saveLocation: 'Save Location',
            selectSaveLocation: 'Select save location',
            googleDrive: 'Google Drive',
            oneDrive: 'OneDrive',
            fileName: 'File Name',
            fileNamePlaceholder: 'Enter file name',
            login: 'Login',
            logout: 'Logout',
            switchAccount: 'Switch Account',
            switchAccountOther: 'Switch Account',
            saving: 'Saving...',
            saveSuccess: 'Save successful',
            saveFailed: 'Save failed',
            saveSuccessTitle: 'LearnPad Saved Successfully!',
            saveSuccessMessage: 'Your LearnPad data has been saved successfully',            downloadSuccess: 'LearnPad downloaded successfully',            
            // Import
            importTitle: 'Import LearnPad',
            importFile: 'Import File',
            selectImportChannel: 'Select import channel for LearnPad file',
            importFromDevice: 'Import from my device',
            importFromLocal: 'Import LearnPad from my device',
            importFromCloud: 'Import from',
            importFromGoogleDrive: 'Import LearnPad from Google Drive',
            importFromOneDrive: 'Import LearnPad from OneDrive',
            importFrom: 'Import LearnPad from',
            selectFile: 'Select file from your computer',
            comingSoon: 'Coming Soon',
            importing: 'Importing...',
            importSuccess: 'Import successful',
            importFailed: 'Import failed',
            noFilesFound: 'No files found',
            selectJsonFile: 'Select JSON File',
            loading: 'Loading…',
            connectGoogleDrive: 'Connect Google Drive',
            connectOneDrive: 'Connect OneDrive',
            pleaseLogin: 'Please login',
            selectBoardsToImport: 'Select LearnPads to Import',
            foundBoards: 'Found',
            boards: 'LearnPad(s)',
            selectAll: 'Select All',
            deselectAll: 'Deselect All',
            importAll: 'Import All LearnPads',
            importSelected: 'Import',
            ok: 'OK',
            importSuccessTitle: 'Selected LearnPads Imported Successfully',
            importSuccessMessage: 'The system has successfully imported the selected LearnPads.<br>You can view all LearnPads<br>in the Table of Contents menu.',
            noBoardsToImport: 'No LearnPads to import',
            
            // Import - File selection modal
            selectFileTitle: 'Select File',
            fileSelectGoogleDrive: 'Select JSON file from Google Drive',
            fileSelectOneDrive: 'Select JSON file from OneDrive',
            fileName: 'File Name',
            fileSize: 'Size',
            lastModified: 'Last Modified',
            selectFileButton: 'Select',
            cancelButton: 'Cancel',
            noJsonFiles: 'No JSON files found',
            noJsonFilesDesc: 'No LearnPad files (*.json) found in your account',
            loadFilesFailed: 'Failed to load files',
            downloadFileFailed: 'Failed to download file',
            pleaseSelectFile: 'Please select a file',
            loadingFiles: 'Loading files…',
            
            // Progress
            preparing: 'Preparing data...',
            uploading: 'Uploading...',
            downloading: 'Downloading...',
            processing: 'Processing...',
            encrypting: 'Encrypting...',
            decrypting: 'Decrypting...',
            creatingFile: 'Creating file...',
            uploadingToGoogleDrive: 'Uploading to Google Drive...',
            uploadingToOneDrive: 'Uploading to OneDrive...',
            savingData: 'Saving data...',
            savingLearnpad: 'Saving LearnPad',
            saving: 'Saving...',
            checkingData: 'Checking data...',
            convertingData: 'Converting LearnPad data...',
            summingData: 'Summarizing data...',
            startingUpload: 'Starting upload...',
            processingData: 'Processing data...',
            downloadingFile: 'Downloading file...',
            
            // Errors
            errorNoBoards: 'No LearnPad boards to save',
            errorInvalidFile: 'Invalid file',
            errorTokenExpired: 'Token expired, please login again',
            errorNetworkFailed: 'Network connection failed',
            errorLoginGoogleDrive: 'Please login to Google Drive first',
            errorLoginOneDrive: 'Please login to OneDrive first',
            errorInvalidFile: 'Invalid file',
            errorTokenExpired: 'Token expired, please login again',
            errorNetworkFailed: 'Network connection failed',
            saveStorageNotice: 'Saving LearnPad to Google Drive or OneDrive will use your account storage space',
            loginPrompt: 'Please login to',
            loginButton: 'Login to',
            importErrorInvalidFile: 'Import failed: Invalid or corrupted file',
            importErrorDecryption: 'Import failed: Unable to decrypt file',
            importErrorValidation: 'Import failed: File validation error',
            importErrorQuotaExceeded: 'Cannot import LearnPad\n\nThe data size exceeds the storage limit supported by the browser/app\n\nPlease clear your storage space and try importing again',
            
            // Complaint/Warning modal
            copySuccess: 'Copy success',
            copyFailed: 'Copy failed',
        }
    };

    /**
     * Get labels for specified language
     * @param {string} lang - 'th' or 'en'
     * @returns {object} Labels object for the language
     */
    LABELS.getLabels = function(lang) {
        return this[lang] || this.th; // Default to Thai if lang not found
    };

    // Export to global scope
    window.LearnpadLabels = LABELS;

})(window);
