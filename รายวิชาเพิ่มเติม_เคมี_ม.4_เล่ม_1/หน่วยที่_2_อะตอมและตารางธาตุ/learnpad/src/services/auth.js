/**
 * LearnPad Authentication Service
 * Combines PostMessage communication and OAuth token management
 * 
 * Architecture:
 * - Event-driven pattern (CustomEvent dispatch)
 * - No React/MobX dependencies
 * - Handles iframe/WebView parent communication
 * - OAuth token storage and validation
 * 
 * Module Responsibilities:
 * 1. PostMessage: Communication with parent window (iframe/Flutter WebView)
 * 2. OAuth: Token management for Google Drive and OneDrive
 * 
 * @exports window.LearnpadAuth
 */

(function() {
    'use strict';

    // ===========================
    // CONSTANTS
    // ===========================
    
    const GOOGLE_TOKEN_KEY = 'learnpad_google_token';
    const GOOGLE_PROFILE_KEY = 'learnpad_google_profile';
    const ONEDRIVE_TOKEN_KEY = 'learnpad_onedrive_token';
    const ONEDRIVE_PROFILE_KEY = 'learnpad_onedrive_profile';
    const TOKEN_LIFETIME_MS = 3600000; // 1 hour

    // ===========================
    // STATE MANAGEMENT
    // ===========================
    
    const state = {
        // User information
        userId: null,
        email: null,
        firstName: null,
        lastName: null,
        
        // Disclaimer/Workbook config
        workbookId: null, // disclaimer.id = unique Smart-PPT identifier (used as assetId)
        clientId: null,
        bookName: null,
        consentType: null,
        serviceUrl: null,
        apiKey: null,
        
        // LearnPad configuration
        googleEnabled: null,
        microsoftEnabled: null,
        isVisibleDownloadDialog: null,
        isNetwork: null,
        lang: 'th', // Default language (from parent via postMessage)
        
        // Flags
        isInitialized: false,
        isInIframe: window.self !== window.top,
        isInWebView: !!(window.flutter_inappwebview),
    };

    // ===========================
    // POSTMESSAGE: Message Handling
    // ===========================
    
    /**
     * Bootstrap listener - Catches messages before DOM ready
     * Handles: userInfo, oauth:response
     */
    function bootstrapListener(event) {
        try {
            console.warn('[LearnPad Auth] 📨 Raw message received:', event.data);
            
            const data = typeof event.data === 'object' ? event.data : JSON.parse(event.data);
            if (!data || typeof data !== 'object') {
                console.warn('[LearnPad Auth] ⚠️ Invalid message data, ignoring');
                return;
            }

            let { type, payload } = data;
            console.warn('[LearnPad Auth] 📋 Parsed message:', { type, hasPayload: !!payload });

            // Handle Flutter message format: "response" → "oauth:response"
            if (type === 'response' && payload?.provider) {
                console.warn('[LearnPad Auth] 🔄 Converting Flutter format: response → oauth:response');
                type = 'oauth:response';
            }

            // Early-handle OAuth response
            if (type === 'oauth:response' && payload) {
                console.warn('[LearnPad Auth] ✅ Detected oauth:response, calling handleOAuthResponse...');
                handleOAuthResponse(payload, data.action);
                return;
            }

            // Handle userInfo
            if (type !== 'userInfo') {
                console.warn('[LearnPad Auth] ℹ️ Message type not handled:', type);
                return;
            }

            // Support both new format (with payload) and old format (flat)
            let userData = payload && typeof payload === 'object' ? payload : data;
            if (!userData) return;

            // Support both correct spelling (disclaimer) and typo (discliamer)
            const disclaimerData = userData.discliamer || userData.disclaimer;

            // Update state
            state.userId = userData.userId || null;
            state.email = userData.email || null;
            state.firstName = userData.firstName || null;
            state.lastName = userData.lastName || null;
            state.workbookId = disclaimerData?.id || null; // This is the unique Smart-PPT identifier
            state.clientId = disclaimerData?.clientId || null;
            state.bookName = disclaimerData?.bookName || null;
            state.consentType = disclaimerData?.consentType || null;
            state.serviceUrl = disclaimerData?.serviceUrl || null;
            state.apiKey = disclaimerData?.apiKey || null;
            state.googleEnabled = userData.learnPad?.google?.enabled || null;
            state.microsoftEnabled = userData.learnPad?.microsoft?.enabled || null;
            state.isVisibleDownloadDialog = userData.learnPad?.isVisibleDownloadDialog || null;
            state.isNetwork = userData.learnPad?.isNetwork || null;
            state.lang = (userData.lang === 'en' || userData.lang === 'th') ? userData.lang : 'th'; // Capture language from parent
            
            // Mark as initialized (postMessage received)
            state.isInitialized = true;

            // Configure DisclaimerService if available
            if (state.serviceUrl && state.apiKey && window.LearnpadDisclaimer) {
                try {
                    window.LearnpadDisclaimer.configure({
                        serviceUrl: state.serviceUrl,
                        apiKey: state.apiKey
                    });
                } catch (err) {
                    console.error('[LearnPad Auth] Failed to configure DisclaimerService:', err);
                }
            }

            // Dispatch custom event for components to listen
            window.dispatchEvent(new CustomEvent('learnpad:userinfo', { detail: state }));

        } catch (err) {
            console.error('[LearnPad Auth] Bootstrap listener error:', err);
        }
    }

    /**
     * OAuth response handler
     * Dispatches provider-specific events
     */
    function handleOAuthResponse(payload, action) {
        const { provider, accessToken, expiresAt, accountId, scopes } = payload;

        console.warn('[LearnPad Auth] 🔐 OAuth response received:', {
            provider,
            action,
            hasAccessToken: !!accessToken,
            hasExpiresAt: !!expiresAt,
            expiresAt
        });

        if (!accessToken || !expiresAt) {
            console.warn('[LearnPad Auth] OAuth response missing token or expiresAt:', {
                provider,
                hasAccessToken: !!accessToken,
                hasExpiresAt: !!expiresAt
            });
            return;
        }

        // Store token based on provider
        if (provider === 'googleDrive' || provider === 'google') {
            console.warn('[LearnPad Auth] ✅ Storing Google token...');
            GoogleOAuth.storeToken(accessToken, expiresAt, scopes, action);
        } else if (provider === 'oneDrive') {
            console.warn('[LearnPad Auth] ✅ Storing OneDrive token...');
            OneDriveOAuth.storeToken(accessToken, expiresAt, accountId, action);
        } else {
            console.warn('[LearnPad Auth] Unknown OAuth provider:', provider);
        }
    }

    /**
     * Send OAuth request to parent window
     */
    function sendOAuthRequest(provider, action = 'login') {
        if (!state.isInIframe && !state.isInWebView) {
            console.warn('[LearnPad Auth] Not in iframe or WebView, cannot send OAuth request');
            return false;
        }

        const message = {
            type: 'oauth:request',
            action: action, // 'login' or 'switchAccount'
            payload: {
                provider: provider, // 'google' or 'oneDrive'
                feature: 'learnpad'
            }
        };

        try {
            // Check if we're in Flutter WebView
            if (state.isInWebView && window.flutter_inappwebview?.callHandler) {
                window.flutter_inappwebview.callHandler('oauthRequest', message)
                    .then(response => {
                        console.log('[LearnPad Auth] OAuth request sent (Flutter):', provider);
                        if (response) {
                            handleOAuthResponse(response.payload, action);
                        }
                    })
                    .catch(err => {
                        console.error('[LearnPad Auth] Flutter callHandler error:', err);
                    });
                return true;
            }

            // Send to parent iframe
            if (state.isInIframe) {
                window.parent.postMessage(message, '*');
                console.log('[LearnPad Auth] OAuth request sent (iframe):', provider);
                return true;
            }

        } catch (err) {
            console.error('[LearnPad Auth] Failed to send OAuth request:', err);
            return false;
        }

        return false;
    }

    /**
     * Request Google Drive folder picker (via postMessage)
     * Returns: Promise<{folderId: string} | undefined>
     * - undefined = user cancelled
     * - {folderId} = success
     */
    function requestGoogleDriveFolderPicker() {
        return new Promise((resolve) => {
            if (!state.isInIframe && !state.isInWebView) {
                // Not in iframe/webview, use root folder
                resolve({ folderId: 'root' });
                return;
            }

            // Setup one-time listener for response
            const handleResponse = (event) => {
                try {
                    const data = typeof event.data === 'object' ? event.data : JSON.parse(event.data);
                    
                    if (data.type === 'googleDrive:folderSelected') {
                        window.removeEventListener('message', handleResponse);
                        resolve({ folderId: data.payload?.folderId || 'root' });
                    } else if (data.type === 'googleDrive:folderCancelled') {
                        window.removeEventListener('message', handleResponse);
                        resolve(undefined); // User cancelled
                    }
                } catch (err) {
                    console.error('[LearnPad Auth] Folder picker response error:', err);
                }
            };

            window.addEventListener('message', handleResponse);

            // Set timeout (30 seconds)
            setTimeout(() => {
                window.removeEventListener('message', handleResponse);
                resolve({ folderId: 'root' }); // Fallback to root on timeout
            }, 30000);

            // Send request
            const message = {
                type: 'googleDrive:selectFolder',
                timestamp: Date.now()
            };

            if (state.isInWebView && window.flutter_inappwebview) {
                window.flutter_inappwebview.callHandler('messageHandler', message);
            } else if (window.parent && window.parent !== window) {
                window.parent.postMessage(message, '*');
            } else {
                resolve({ folderId: 'root' }); // Fallback
            }
        });
    }

    /**
     * Request OneDrive folder picker (via postMessage)
     * Returns: Promise<{folderId: string} | undefined>
     */
    function requestOneDriveFolderPicker() {
        return new Promise((resolve) => {
            if (!state.isInIframe && !state.isInWebView) {
                resolve({ folderId: 'root' });
                return;
            }

            const handleResponse = (event) => {
                try {
                    const data = typeof event.data === 'object' ? event.data : JSON.parse(event.data);
                    
                    if (data.type === 'oneDrive:folderSelected') {
                        window.removeEventListener('message', handleResponse);
                        resolve({ folderId: data.payload?.folderId || 'root' });
                    } else if (data.type === 'oneDrive:folderCancelled') {
                        window.removeEventListener('message', handleResponse);
                        resolve(undefined);
                    }
                } catch (err) {
                    console.error('[LearnPad Auth] Folder picker response error:', err);
                }
            };

            window.addEventListener('message', handleResponse);

            setTimeout(() => {
                window.removeEventListener('message', handleResponse);
                resolve({ folderId: 'root' });
            }, 30000);

            const message = {
                type: 'oneDrive:selectFolder',
                timestamp: Date.now()
            };

            if (state.isInWebView && window.flutter_inappwebview) {
                window.flutter_inappwebview.callHandler('messageHandler', message);
            } else if (window.parent && window.parent !== window) {
                window.parent.postMessage(message, '*');
            } else {
                resolve({ folderId: 'root' });
            }
        });
    }

    // ===========================
    // OAUTH: Google Drive
    // ===========================
    
    const GoogleOAuth = {
        /**
         * Store token from postMessage
         */
        storeToken(accessToken, expiresAt, scopes, action) {
            const tokenData = {
                access_token: accessToken,
                expires_at: expiresAt || Date.now() + TOKEN_LIFETIME_MS,
                created_at: Date.now(),
                scopes: scopes || []
            };

            try {
                localStorage.setItem(GOOGLE_TOKEN_KEY, JSON.stringify(tokenData));
// Clear profile cache to force refresh
                this.clearProfile();
                
                console.warn('[LearnPad Auth] 💾 Google token stored, dispatching event...');
                
                // Dispatch event (matches aksorn-tool pattern)
                window.dispatchEvent(new CustomEvent('oauth:google:tokenReceived', {
                    detail: { action, expiresAt, scopes }
                }));
                
                console.warn('[LearnPad Auth] ✨ oauth:google:tokenReceived event dispatched');
            } catch (err) {
                console.error('[LearnPad Auth] Failed to store Google token:', err);
            }
        },

        /**
         * Get stored token if valid
         */
        getToken() {
            try {
                const stored = localStorage.getItem(GOOGLE_TOKEN_KEY);
                if (!stored) return null;

                const tokenData = JSON.parse(stored);
                
                // Check if token is still valid
                if (Date.now() < tokenData.expires_at) {
                    return tokenData.access_token;
                } else {
                    // Token expired
                    this.clearToken();
                    return null;
                }
            } catch (err) {
                console.error('[LearnPad Auth] Failed to get Google token:', err);
                return null;
            }
        },

        /**
         * Check if logged in
         */
        isLoggedIn() {
            return !!this.getToken();
        },

        /**
         * Clear token (logout)
         */
        clearToken() {
            try {
                localStorage.removeItem(GOOGLE_TOKEN_KEY);
                this.clearProfile();
                window.dispatchEvent(new CustomEvent('learnpad:google:logout'));
} catch (err) {
                console.error('[LearnPad Auth] Failed to clear Google token:', err);
            }
        },

        /**
         * Fetch and cache profile
         */
        async fetchProfile(force = false) {
            try {
                // Check cache first
                if (!force) {
                    const cached = localStorage.getItem(GOOGLE_PROFILE_KEY);
                    if (cached) {
                        return JSON.parse(cached);
                    }
                }

                const token = this.getToken();
                if (!token) return null;

                // Fetch profile from Google
                const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
                    headers: { 'Authorization': `Bearer ${token}` }
                });

                if (!response.ok) {
                    console.error('[LearnPad Auth] Failed to fetch Google profile:', response.status);
                    return null;
                }

                const profile = await response.json();
                
                // Cache profile
                localStorage.setItem(GOOGLE_PROFILE_KEY, JSON.stringify(profile));
                
                return profile;
            } catch (err) {
                console.error('[LearnPad Auth] Error fetching Google profile:', err);
                return null;
            }
        },

        /**
         * Clear profile cache
         */
        clearProfile() {
            try {
                localStorage.removeItem(GOOGLE_PROFILE_KEY);
            } catch (err) {
                console.error('[LearnPad Auth] Failed to clear Google profile:', err);
            }
        }
    };

    // ===========================
    // OAUTH: OneDrive
    // ===========================
    
    const OneDriveOAuth = {
        /**
         * Store token from postMessage
         */
        storeToken(accessToken, expiresAt, accountId, action) {
            const tokenData = {
                access_token: accessToken,
                expires_at: expiresAt || Date.now() + TOKEN_LIFETIME_MS,
                created_at: Date.now(),
                account_id: accountId || null
            };

            try {
                localStorage.setItem(ONEDRIVE_TOKEN_KEY, JSON.stringify(tokenData));
// Clear profile cache
                this.clearProfile();
                
                console.warn('[LearnPad Auth] 💾 OneDrive token stored, dispatching event...');
                
                // Dispatch event (matches aksorn-tool pattern)
                window.dispatchEvent(new CustomEvent('oauth:onedrive:tokenReceived', {
                    detail: { action, expiresAt, accountId }
                }));
                
                console.warn('[LearnPad Auth] ✨ oauth:onedrive:tokenReceived event dispatched');
            } catch (err) {
                console.error('[LearnPad Auth] Failed to store OneDrive token:', err);
            }
        },

        /**
         * Get stored token if valid
         */
        getToken() {
            try {
                const stored = localStorage.getItem(ONEDRIVE_TOKEN_KEY);
                if (!stored) return null;

                const tokenData = JSON.parse(stored);
                
                // Check if token is still valid
                if (Date.now() < tokenData.expires_at) {
                    return tokenData.access_token;
                } else {
                    // Token expired
                    this.clearToken();
                    return null;
                }
            } catch (err) {
                console.error('[LearnPad Auth] Failed to get OneDrive token:', err);
                return null;
            }
        },

        /**
         * Check if logged in
         */
        isLoggedIn() {
            return !!this.getToken();
        },

        /**
         * Clear token (logout)
         */
        clearToken() {
            try {
                localStorage.removeItem(ONEDRIVE_TOKEN_KEY);
                this.clearProfile();
                window.dispatchEvent(new CustomEvent('learnpad:onedrive:logout'));
} catch (err) {
                console.error('[LearnPad Auth] Failed to clear OneDrive token:', err);
            }
        },

        /**
         * Fetch and cache profile
         */
        async fetchProfile(force = false) {
            try {
                // Check cache first
                if (!force) {
                    const cached = localStorage.getItem(ONEDRIVE_PROFILE_KEY);
                    if (cached) {
                        return JSON.parse(cached);
                    }
                }

                const token = this.getToken();
                if (!token) return null;

                // Fetch profile from Microsoft Graph
                const response = await fetch('https://graph.microsoft.com/v1.0/me', {
                    headers: { 'Authorization': `Bearer ${token}` }
                });

                if (!response.ok) {
                    console.error('[LearnPad Auth] Failed to fetch OneDrive profile:', response.status);
                    return null;
                }

                const profile = await response.json();
                
                // Cache profile
                localStorage.setItem(ONEDRIVE_PROFILE_KEY, JSON.stringify(profile));
                
                return profile;
            } catch (err) {
                console.error('[LearnPad Auth] Error fetching OneDrive profile:', err);
                return null;
            }
        },

        /**
         * Clear profile cache
         */
        clearProfile() {
            try {
                localStorage.removeItem(ONEDRIVE_PROFILE_KEY);
            } catch (err) {
                console.error('[LearnPad Auth] Failed to clear OneDrive profile:', err);
            }
        }
    };

    // ===========================
    // PUBLIC API
    // ===========================
    
    window.LearnpadAuth = {
        // PostMessage State
        getState: () => ({ ...state }),
        getUserId: () => state.userId,
        getWorkbookId: () => state.workbookId,
        getGoogleEnabled: () => state.googleEnabled,
        getMicrosoftEnabled: () => state.microsoftEnabled,
        getLanguage: () => state.lang, // Get current global language
        setLanguage: (lang) => {
            if (!window.LearnpadLabels[lang]) {
                console.error('[LearnPad Auth] Invalid language:', lang);
                return false;
            }
            state.lang = lang;
            console.log('[LearnPad Auth] Global language changed to:', lang);
            return true;
        },
        isInIframe: () => state.isInIframe,
        isInWebView: () => state.isInWebView,
        isReady: () => state.isInitialized,
        
        // Disclaimer Config (added for Task #2)
        getDisclaimerConfig: () => ({
            consentId: state.workbookId,
            clientId: state.clientId,
            consentType: state.consentType,
            serviceUrl: state.serviceUrl,
            apiKey: state.apiKey,
            bookName: state.bookName
        }),
        isReady: () => state.isInitialized,
        
        // Disclaimer Config (added for Task #2)
        getDisclaimerConfig: () => ({
            consentId: state.workbookId,
            clientId: state.clientId,
            consentType: state.consentType,
            serviceUrl: state.serviceUrl,
            apiKey: state.apiKey,
            bookName: state.bookName
        }),
        
        // OAuth Requests
        requestGoogleLogin: () => sendOAuthRequest('google', 'login'),
        requestOneDriveLogin: () => sendOAuthRequest('oneDrive', 'login'),
        requestGoogleSwitch: () => sendOAuthRequest('google', 'switchAccount'),
        requestOneDriveSwitch: () => sendOAuthRequest('oneDrive', 'switchAccount'),
        
        // Folder Pickers
        requestGoogleDriveFolderPicker,
        requestOneDriveFolderPicker,
        
        // OAuth - Google
        google: {
            isLoggedIn: () => GoogleOAuth.isLoggedIn(),
            getToken: () => GoogleOAuth.getToken(),
            fetchProfile: (force) => GoogleOAuth.fetchProfile(force),
            logout: () => GoogleOAuth.clearToken(),
        },
        
        // OAuth - OneDrive
        onedrive: {
            isLoggedIn: () => OneDriveOAuth.isLoggedIn(),
            getToken: () => OneDriveOAuth.getToken(),
            fetchProfile: (force) => OneDriveOAuth.fetchProfile(force),
            logout: () => OneDriveOAuth.clearToken(),
        },
        
        /**
         * Get Smart-PPT asset ID
         * CRITICAL: Uses workbookId (disclaimer.id) as unique identifier
         * @returns {string|null} Asset ID (workbookId)
         */
        getAssetId: () => state.workbookId
    };

    // ===========================
    // INITIALIZATION
    // ===========================
    
    function init() {
        if (state.isInitialized) return;

        // Attach bootstrap listener
        window.addEventListener('message', bootstrapListener);
        state.isInitialized = true;
}

    // Auto-initialize on script load
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
