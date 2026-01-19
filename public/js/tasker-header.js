// public/js/tasker-header.js
document.addEventListener('DOMContentLoaded', function () {
    const API_BASE_URL = 'http://localhost:3001';
    let token = localStorage.getItem('token');
    let currentUserForHeader = null;
    let socket; // WebSocket instance

    // --- DOM Element Selectors ---
    const taskerHeaderProfileImg = document.getElementById('tasker-header-profile-img');
    const ordersDropdownTrigger = document.getElementById('orders-dropdown-trigger');
    const ordersDropdownMenu = document.getElementById('orders-dropdown-menu');
    const burgerMenuToggleBtnTasker = document.getElementById('burger-menu-toggle-tasker');
    
    const notificationBellBtn = document.querySelector('.tasker-main-header .tasker-header-icons .header-icon-dropdown-wrapper a[aria-label="Notifications"], .tasker-main-header .tasker-header-icons > a[aria-label="Notifications"]'); // Made selector slightly more general for bell
    let notificationDropdown = null; // Initialize to null

    const taskerMessagesIcon = document.querySelector('.tasker-main-header .tasker-header-icons .header-icon-dropdown-wrapper a[aria-label="Messages"], .tasker-main-header .tasker-header-icons a[aria-label="Messages"]'); 
    const taskerSidebar = document.getElementById('tasker-sidebar');
    const mainPageContainer = document.querySelector('.dashboard-page-container') ||
                              document.querySelector('.my-gigs-container') ||
                              document.querySelector('.container') ||
                              document.body;

    // --- Attempt to find the notification dropdown menu ONCE after DOM is loaded (Exhaustive Search) ---
    if (notificationBellBtn) {
        console.log("TaskerHeader: Notification bell button found:", notificationBellBtn);
        let tempDropdown = null;

        // Attempt 1: Original method (dropdown inside wrapper, wrapper is ancestor of bell)
        const wrapperAttempt1 = notificationBellBtn.closest('.header-icon-dropdown-wrapper');
        if (wrapperAttempt1) {
            console.log("TaskerHeader: Initial Search - Attempt 1: Found potential wrapper:", wrapperAttempt1);
            tempDropdown = wrapperAttempt1.querySelector('.dropdown-menu, .notifications-dropdown');
            if (tempDropdown) {
                console.log("TaskerHeader: Initial Search - Attempt 1: SUCCESS - Found dropdown in wrapper:", tempDropdown);
                notificationDropdown = tempDropdown;
            } else {
                console.warn("TaskerHeader: Initial Search - Attempt 1: FAILED - Dropdown not in wrapper. Wrapper HTML:", wrapperAttempt1.innerHTML);
            }
        } else {
            console.warn("TaskerHeader: Initial Search - Attempt 1: FAILED - No '.header-icon-dropdown-wrapper' found as ancestor of bell.");
        }

        // Attempt 2: Dropdown as sibling of the wrapper (if wrapper was found)
        if (!notificationDropdown && wrapperAttempt1) {
            console.log("TaskerHeader: Initial Search - Attempt 2: Checking sibling of wrapper...");
            const wrapperSibling = wrapperAttempt1.nextElementSibling;
            if (wrapperSibling && (wrapperSibling.classList.contains('dropdown-menu') || wrapperSibling.classList.contains('notifications-dropdown'))) {
                console.log("TaskerHeader: Initial Search - Attempt 2: SUCCESS - Found dropdown as sibling of wrapper:", wrapperSibling);
                notificationDropdown = wrapperSibling;
            } else {
                console.warn("TaskerHeader: Initial Search - Attempt 2: FAILED - Wrapper's next sibling is not a valid dropdown:", wrapperSibling);
            }
        }

        // Attempt 3: Dropdown as sibling of the bell button itself
        if (!notificationDropdown) {
            console.log("TaskerHeader: Initial Search - Attempt 3: Checking sibling of bell button...");
            const bellSibling = notificationBellBtn.nextElementSibling;
            if (bellSibling && (bellSibling.classList.contains('dropdown-menu') || bellSibling.classList.contains('notifications-dropdown'))) {
                console.log("TaskerHeader: Initial Search - Attempt 3: SUCCESS - Found dropdown as sibling of bell button:", bellSibling);
                notificationDropdown = bellSibling;
            } else {
                console.warn("TaskerHeader: Initial Search - Attempt 3: FAILED - Bell's next sibling is not a valid dropdown:", bellSibling);
            }
        }
        
        // Attempt 4: Dropdown as sibling of the bell button's PARENT
        if (!notificationDropdown && notificationBellBtn.parentElement) {
            console.log("TaskerHeader: Initial Search - Attempt 4: Checking sibling of bell button's parent...");
            const bellParentSibling = notificationBellBtn.parentElement.nextElementSibling;
            if (bellParentSibling && (bellParentSibling.classList.contains('dropdown-menu') || bellParentSibling.classList.contains('notifications-dropdown'))) {
                console.log("TaskerHeader: Initial Search - Attempt 4: SUCCESS - Found dropdown as sibling of bell's parent:", bellParentSibling);
                notificationDropdown = bellParentSibling;
            } else {
                console.warn("TaskerHeader: Initial Search - Attempt 4: FAILED - Bell's parent's next sibling is not a valid dropdown:", bellParentSibling);
            }
        }
        
        // Attempt 5: Dropdown as a child of the bell button's PARENT (if bell is not in a wrapper but its parent holds the menu)
        if (!notificationDropdown && notificationBellBtn.parentElement) {
            console.log("TaskerHeader: Initial Search - Attempt 5: Checking child of bell button's parent...");
            tempDropdown = notificationBellBtn.parentElement.querySelector('.dropdown-menu, .notifications-dropdown');
            if (tempDropdown && tempDropdown !== notificationBellBtn) { // Ensure it's not the bell itself if it has .dropdown-menu by mistake
                 console.log("TaskerHeader: Initial Search - Attempt 5: SUCCESS - Found dropdown as child of bell's parent:", tempDropdown);
                 notificationDropdown = tempDropdown;
            } else {
                 console.warn("TaskerHeader: Initial Search - Attempt 5: FAILED - No valid dropdown found as child of bell's parent.");
            }
        }

        if (notificationDropdown) {
            console.log("TaskerHeader: Initial Search - FINAL SUCCESS: Notification dropdown element identified:", notificationDropdown);
        } else {
            console.error("TaskerHeader: Initial Search - FINAL FAILURE: All attempts to find notification dropdown failed. Please check HTML structure and selectors. Bell button parent:", notificationBellBtn.parentElement);
        }
    } else {
        console.warn("TaskerHeader: Notification bell button (notificationBellBtn) itself was not found. Notification functionality will be severely impaired.");
    }

    // --- Utility Functions ---
    function sanitizeHeaderImageUrl(url, isFallback = false, defaultImg = 'images/default-avatar.png') {
        console.log(`TaskerHeader: sanitizeHeaderImageUrl called with URL: ${url}`); // Added log
        if (isFallback || !url || typeof url !== 'string' || url.trim() === "") return defaultImg;
        if (url.startsWith('http')) return url;
        if (url.startsWith('/uploads')) return `${API_BASE_URL}${url}`;
        if (url.startsWith('/')) return `${API_BASE_URL}${url}`;
        return `${API_BASE_URL}/${url}`;
    }

    function updateHeaderProfileImage(profileData) {
        if (taskerHeaderProfileImg) {
            if (profileData && profileData.profilePictureUrl) {
                taskerHeaderProfileImg.src = sanitizeHeaderImageUrl(profileData.profilePictureUrl);
                taskerHeaderProfileImg.alt = (profileData?.firstName || 'User') + "'s Profile";
            } else {
                taskerHeaderProfileImg.src = sanitizeHeaderImageUrl(null, true);
                taskerHeaderProfileImg.alt = 'Profile';
            }
            taskerHeaderProfileImg.onerror = function() { // Fallback for the image itself
                this.onerror=null;
                this.src=sanitizeHeaderImageUrl(null, true);
                this.alt='Profile';
            };
        }
    }

    function isPublicPage() {
        const publicPages = ['login.html', 'signup.html', 'signup-step2.html', 'index.html', ''];
        const currentPathFile = window.location.pathname.substring(window.location.pathname.lastIndexOf('/') + 1) || 'index.html';
        return publicPages.includes(currentPathFile) || window.location.pathname.startsWith('/service-detail.html');
    }

    // --- Authentication and Session Management ---
    
    // Add function to clear all authentication data and prevent token confusion
    function clearAllAuthData() {
        console.log("TaskerHeader: Clearing all authentication data to prevent token confusion");
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        // Clear any other potential auth-related data
        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && (key.includes('token') || key.includes('user') || key.includes('auth'))) {
                keysToRemove.push(key);
            }
        }
        keysToRemove.forEach(key => localStorage.removeItem(key));
        currentUserForHeader = null;
        token = null;
    }
    
    // Add function to validate token consistency - only validates if both token and user data exist
    function validateTokenConsistency() {
        const currentToken = localStorage.getItem('token');
        const currentUser = localStorage.getItem('user');
        
        // If no token, that's fine - user might not be logged in
        if (!currentToken) {
            return true; // Not logged in is a valid state
        }
        
        // If token exists but no user data, that's also fine - user data will be fetched
        if (!currentUser) {
            console.log("TaskerHeader: Token exists but no user data - will be fetched during profile load");
            return true; // User data will be fetched by fetchTaskerHeaderUserProfile
        }
        
        // Only validate if both token and user data exist
        try {
            const tokenPayload = JSON.parse(atob(currentToken.split('.')[1]));
            const userData = JSON.parse(currentUser);
            
            if (tokenPayload.userId !== userData._id) {
                console.error(`TaskerHeader: TOKEN-USER MISMATCH DETECTED! Token userId: ${tokenPayload.userId}, User data ID: ${userData._id}. Clearing all auth data.`);
                clearAllAuthData();
                return false;
            }
            
            // Check token expiry
            if (tokenPayload.exp * 1000 < Date.now()) {
                console.warn("TaskerHeader: Token has expired. Clearing auth data.");
                clearAllAuthData();
                return false;
            }
            
            console.log("TaskerHeader: Token consistency validation passed");
            return true;
        } catch (e) {
            console.error("TaskerHeader: Error validating token consistency:", e.message);
            clearAllAuthData();
            return false;
        }
    }

    async function handleTaskerHeaderLogout(callApi = true) {
        console.log("TaskerHeader: handleTaskerHeaderLogout called. Call API:", callApi); // Log at the beginning
        if (callApi) {
            const currentTokenOnLogout = localStorage.getItem('token');
            if (currentTokenOnLogout) {
                try {
                    await fetch(`${API_BASE_URL}/api/auth/logout`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${currentTokenOnLogout}` }
                    });
                } catch (error) { console.error("TaskerHeader: Error calling backend logout API:", error); }
            }
        }
        if (socket && socket.readyState === WebSocket.OPEN) {
            console.log("TaskerHeader: Closing WebSocket connection on logout.");
            socket.close(1000, "User logged out"); // 1000 indicates a normal closure
        }
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        currentUserForHeader = null;
        token = null;
        if (!isPublicPage()) {
            if (!window.location.pathname.endsWith('login.html')) {
                console.log("TaskerHeader: Redirecting to login.html from handleTaskerHeaderLogout.");
                window.location.href = 'login.html';
            }
        } else {
            updateHeaderProfileImage(null);
            // Potentially update other UI elements that depend on login state for public pages
        }
    }
    window.handleTaskerHeaderLogout = handleTaskerHeaderLogout; // Make global

    async function fetchTaskerHeaderUserProfile() {
        token = localStorage.getItem('token');        console.log("TaskerHeader: fetchTaskerHeaderUserProfile. Token from LS at START:", token ? token.substring(0,10)+"..." : "NULL");
        if (!token) {
            console.log("TaskerHeader: No token found in fetchTaskerHeaderUserProfile, attempting soft logout."); // Added log
            handleTaskerHeaderLogout(false); // Attempt a soft logout which might redirect
            return null;
        }
        try {
            const response = await fetch(`${API_BASE_URL}/api/users/profile`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Cache-Control': 'no-cache, no-store, must-revalidate', // Ensure fresh data
                    'Pragma': 'no-cache',
                    'Expires': '0'
                }
            });
            console.log("TaskerHeader: Profile fetch response status:", response.status);
            if (!response.ok) {
                if ((response.status === 401 || response.status === 403)) {
                    if(!isPublicPage()){
                        console.warn(`TaskerHeader: Profile fetch ${response.status}. Logging out.`);
                        await handleTaskerHeaderLogout(false);
                    } else {
                         console.warn(`TaskerHeader: Profile fetch ${response.status} on public page. Clearing local data.`);
                        localStorage.removeItem('token'); localStorage.removeItem('user'); token = null; currentUserForHeader = null;
                    }
                } else {
                     console.error(`TaskerHeader: Profile fetch failed with status: ${response.status}`);
                }
                return null;
            }
            const freshUser = await response.json();
            if (freshUser && freshUser._id) {
                console.log("TaskerHeader: Profile fetched successfully:", freshUser.email);
                localStorage.setItem('user', JSON.stringify(freshUser));
                currentUserForHeader = freshUser;
                console.log("TaskerHeader: Fetched user profile:", currentUserForHeader); // Added log
                
                // Now that both token and user data are available, validate consistency
                if (!validateTokenConsistency()) {
                    console.error("TaskerHeader: Token consistency validation failed after profile fetch. Logging out.");
                    await handleTaskerHeaderLogout(false);
                    return null;
                }
                
                updateHeaderProfileImage(currentUserForHeader);
                // Connect WebSocket only after user profile is fetched and token is confirmed valid
                if (token) connectWebSocket(); // Moved WebSocket connection here
            } else {
                console.warn("TaskerHeader: Fetched profile data is invalid. Logging out.");
                await handleTaskerHeaderLogout(false);
            }
            return null;
        } catch (error) {
            console.error('TaskerHeader: Error fetching user profile:', error.message); // Log specific error message
            if (error.message.includes("token") || error.message.includes("auth")) { // More specific check
                console.log("TaskerHeader: Auth error during profile fetch, logging out.");
                await handleTaskerHeaderLogout(false);
            }
            return null;
        }
    }

    // --- Burger Menu ---
    if (burgerMenuToggleBtnTasker && taskerSidebar && mainPageContainer) {
        burgerMenuToggleBtnTasker.addEventListener('click', (e) => {
            console.log("TaskerHeader: Burger menu toggled."); // Added log
            e.stopPropagation(); taskerSidebar.classList.toggle('open');
            document.body.classList.toggle('sidebar-open-no-scroll', taskerSidebar.classList.contains('open'));
        });
        if (mainPageContainer !== document.body) { // Avoid issues if mainPageContainer is body
            mainPageContainer.addEventListener('click', () => {
                if (taskerSidebar.classList.contains('open')) {
                    taskerSidebar.classList.remove('open');
                    document.body.classList.remove('sidebar-open-no-scroll');
                }
            });
        }
        taskerSidebar.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                if (taskerSidebar.classList.contains('open')) {
                    taskerSidebar.classList.remove('open');
                    document.body.classList.remove('sidebar-open-no-scroll');
                }
            });
        });
    }

    // --- Orders Dropdown ---
    if (ordersDropdownTrigger && ordersDropdownMenu) {
        ordersDropdownTrigger.addEventListener('click', function(event) {
            event.preventDefault();
            event.stopPropagation();
            console.log("TaskerHeader: Orders dropdown toggled.");
            const isShown = ordersDropdownMenu.classList.toggle('show');
            if (isShown && notificationDropdown && notificationDropdown.classList.contains('show')) {
                notificationDropdown.classList.remove('show');
                console.log("TaskerHeader: Hiding notification dropdown because orders dropdown was opened.");
            }
        });
    }

    // --- Notification Bell Dropdown ---
    if (notificationBellBtn) {
        notificationBellBtn.addEventListener('click', function(event) {
            event.preventDefault(); 
            event.stopPropagation();
            console.log("TaskerHeader: Notification bell clicked.");

            if (notificationDropdown) { // Relies on the exhaustive search done at DOMContentLoaded
                const isShown = notificationDropdown.classList.toggle('show');
                console.log("TaskerHeader: Notification dropdown toggled. Currently shown:", isShown);

                if (isShown && ordersDropdownMenu && ordersDropdownMenu.classList.contains('show')) {
                    ordersDropdownMenu.classList.remove('show');
                    console.log("TaskerHeader: Hiding orders dropdown because notification dropdown was opened.");
                }
            } else {
                console.error("TaskerHeader: CRITICAL - Cannot toggle notification dropdown because it was NOT FOUND during initial page load. Check console logs from 'Initial Search' for details on why it failed. The HTML structure might not match expected patterns.");
            }
        });
    }
    // No console.log here for "not found" as it's covered by the initial check when assigning notificationBellBtn

    // --- API Call Functions ---
    async function makeAuthenticatedApiCall(url, options = {}, callerFunctionName = "unknown") {
        const currentToken = localStorage.getItem('token'); // Re-fetch token just before the call
        console.log(`TaskerHeader: makeAuthenticatedApiCall by ${callerFunctionName} for URL: ${url}. Token present: ${!!currentToken}`);

        if (!currentToken) {
            console.warn(`TaskerHeader: No token found for authenticated call by ${callerFunctionName} to ${url}. Aborting.`);
            throw new Error('Authentication token not found.');
        }

        const headers = {
            ...options.headers,
            'Authorization': `Bearer ${currentToken}`,
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0'
        };
        const fetchOptions = { ...options, headers };

        try {
            const response = await fetch(url, fetchOptions);
            console.log(`TaskerHeader: Raw response from ${url} by ${callerFunctionName}:`, response);

            if (!response.ok) {
                let errorData;
                try {
                    errorData = await response.json(); 
                } catch (e) {
                    errorData = { message: response.statusText }; 
                }
                console.error(`TaskerHeader: HTTP error ${response.status} from ${url} by ${callerFunctionName}. Details:`, errorData);
                const errorMessage = errorData.message || `Request failed with status ${response.status}`;
                if (response.status === 401 || response.status === 403) {
                    if (callerFunctionName !== "fetchTaskerHeaderUserProfile") { 
                         handleTaskerHeaderLogout(false); 
                    }
                }
                throw new Error(errorMessage);
            }

            // If response.ok is true, parse and return the JSON data
            const jsonData = await response.json();
            console.log(`TaskerHeader: Parsed JSON from ${url} by ${callerFunctionName}:`, jsonData);
            return jsonData;

        } catch (error) {
            // Catch errors from fetch() itself (network errors) or from response.json() if body is not valid JSON
            console.error(`TaskerHeader: Error in makeAuthenticatedApiCall for ${url} by ${callerFunctionName} (could be network or JSON parsing error):`, error.message);
            throw error; 
        }
    }

    async function fetchUnreadNotificationCountForTaskerHeader() {
        if (!notificationBellBtn) {
            console.log("TaskerHeader: Notification bell button not found, cannot fetch unread count.");
            return;
        }
        console.log("TaskerHeader: Attempting to fetch unread notification count.");
        try {
            const data = await makeAuthenticatedApiCall(`${API_BASE_URL}/api/notifications/unread-count`, { method: 'GET' }, "fetchUnreadNotificationCountForTaskerHeader");
            console.log("TaskerHeader: Unread count response (parsed data):", data); // Log the parsed data
            if (data && typeof data.unreadCount === 'number') {
                updateNotificationBadgeForTaskerHeader(data.unreadCount);
            } else {
                console.warn("TaskerHeader: Invalid or missing unreadCount in parsed response:", data);
                updateNotificationBadgeForTaskerHeader(0);
            }
        } catch (error) {
            console.error('TaskerHeader: Error fetching unread notification count:', error);
            updateNotificationBadgeForTaskerHeader(0);
        }
    }

    function updateNotificationBadgeForTaskerHeader(count) {
        if (!notificationBellBtn) {
            console.log("TaskerHeader: Notification bell button not found, cannot update badge."); // Added log
            return;
        }
        console.log(`TaskerHeader: Updating notification badge with count: ${count}`); // Added log
        let badge = notificationBellBtn.querySelector('.notification-badge');
        if (count > 0) {
            if (!badge) {
                badge = document.createElement('span');
                badge.className = 'notification-badge';
                notificationBellBtn.style.position = 'relative';
                notificationBellBtn.appendChild(badge);
            }
            badge.textContent = count > 9 ? '9+' : count;
        } else {
            if (badge) badge.remove();
        }
    }

    // --- Unread Message Count --- (Copied and adapted from buyer-header.js)
    async function fetchUnreadMessageCountForTaskerHeader() {
        if (!token) return; // No need to fetch if not logged in
        try {
            const response = await fetch(`${API_BASE_URL}/api/messages/unread-count`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) {
                // Handle HTML response for unread count as well
                const errorText = await response.text();
                if (errorText.trim().toLowerCase().startsWith('<!doctype html') || errorText.trim().toLowerCase().startsWith('<html')) {
                    console.warn('TaskerHeader: Server returned HTML for unread-count, session might be invalid.');
                    // Potentially clear token or prompt re-login if this becomes a persistent issue
                    updateMessageBadgeForTaskerHeader(0); // Show 0 if session is likely bad
                    return;
                }
                throw new Error(`Failed to fetch unread message count: ${response.status}`);
            }
            const data = await response.json();
            updateMessageBadgeForTaskerHeader(data.unreadCount);
        } catch (error) {
            console.error('TaskerHeader: Error fetching unread message count:', error);
            updateMessageBadgeForTaskerHeader(0); // Show 0 on error
        }
    }

    function updateMessageBadgeForTaskerHeader(count) {
        if (!taskerMessagesIcon) {
            console.warn("TaskerHeader: Messages icon not found, can't update badge.");
            return;
        }
        let badge = taskerMessagesIcon.querySelector('.notification-badge');
        if (count > 0) {
            if (!badge) {
                badge = document.createElement('span');
                badge.className = 'notification-badge';
                taskerMessagesIcon.appendChild(badge);
            }
            badge.textContent = count > 99 ? '99+' : count;
            badge.style.display = 'flex'; // Ensure it's visible
        } else {
            if (badge) {
                badge.style.display = 'none';
            }
        }
    }

    // --- WebSocket for Real-time Updates ---
    function connectWebSocket() {
        const wsToken = localStorage.getItem('token'); // Use fresh token for WS connection
        if (!wsToken) {
            console.log("TaskerHeader: WebSocket connection aborted, no token.");
            return;
        }

        if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
            console.log(`TaskerHeader: WebSocket already in state ${socket.readyState}. Aborting new connection attempt.`);
            return;
        }

        // Parse the token to get user info for logging
        let tokenUserId = 'unknown';
        try {
            const tokenPayload = JSON.parse(atob(wsToken.split('.')[1]));
            tokenUserId = tokenPayload.userId || 'unknown';
        } catch (e) {
            console.warn("TaskerHeader: Could not parse token payload for logging:", e.message);
        }

        console.log(`TaskerHeader: Attempting to connect new WebSocket for user ${tokenUserId}.`);
        const wsProtocol = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
        // Corrected regex: remove 'http://' or 'https://' from the beginning of API_BASE_URL
        const wsHost = API_BASE_URL.replace(/^https?:\/\//, ''); 
        const wsUrl = `${wsProtocol}${wsHost}?token=${wsToken}`;

        console.log(`TaskerHeader WS: Attempting to connect to WebSocket at ${wsUrl.replace(wsToken, "****")} for user ${tokenUserId}`);

        const currentAttemptSocket = new WebSocket(wsUrl);

        currentAttemptSocket.onopen = () => {
            console.log(`TaskerHeader: WebSocket connection established for user ${tokenUserId}.`);
            socket = currentAttemptSocket; 
        };

        currentAttemptSocket.onmessage = (event) => {
            console.log(`TaskerHeader: WebSocket message received for user ${tokenUserId}:`, event.data);
            try {
                const serverMessage = JSON.parse(event.data);
                console.log(`TaskerHeader WS: Received message for user ${tokenUserId}:`, serverMessage);
                
                if (serverMessage.type === 'connection_confirmed') {
                    if (serverMessage.userId !== tokenUserId) {
                        console.error(`TaskerHeader WS: CRITICAL USER ID MISMATCH! Expected ${tokenUserId}, server confirmed ${serverMessage.userId}. Closing connection.`);
                        currentAttemptSocket.close(1008, "User ID mismatch detected");
                        return;
                    }
                    console.log(`TaskerHeader WS: Connection confirmed for correct user ${tokenUserId}`);
                } else if (serverMessage.type === 'notification') {
                    // The serverMessage itself is the notification object from the backend
                    // It should contain recipientId, type, title, message, link
                    const notificationPayload = serverMessage; // serverMessage is the notification

                    if (notificationPayload.recipientId && notificationPayload.recipientId !== tokenUserId) {
                        console.error(`TaskerHeader WS: Notification recipient mismatch! Expected ${tokenUserId}, received for ${notificationPayload.recipientId}. Discarding notification.`);
                        return;
                    }
                    
                    console.log(`TaskerHeader WS: Processing notification for user ${tokenUserId}:`, notificationPayload);

                    // Check the 'type' field within the notification payload itself
                    if (notificationPayload.type === 'new_message') {
                        console.log("TaskerHeader WS: Notification is a new_message, updating message count only.");
                        fetchUnreadMessageCountForTaskerHeader();
                        // Optionally, show a less intrusive toast or no toast for messages, 
                        // as the badge update might be sufficient.
                        // showTaskerToast("New message received!", "Check your inbox.", 'info'); 
                    } else {
                        console.log("TaskerHeader WS: Notification is not a new_message, showing toast and refreshing general notifications.");
                        if (notificationPayload.title && notificationPayload.message) {
                            showTaskerToast(notificationPayload.title, notificationPayload.message, notificationPayload.type || 'info');
                        }
                        fetchUnreadNotificationCountForTaskerHeader(); // Refresh bell icon count
                    }
                } else {
                    console.log(`TaskerHeader WS: Received unhandled message type for user ${tokenUserId}:`, serverMessage.type, serverMessage);
                }
            } catch (e) {
                console.error(`TaskerHeader: Error parsing WebSocket message for user ${tokenUserId}:`, e, "Raw data:", event.data);
            }
        };

        currentAttemptSocket.onclose = (event) => {
            console.log(`TaskerHeader: WebSocket connection closed for user ${tokenUserId}.`, event);
            if (socket === currentAttemptSocket) {
                socket = null;
            }
        };

        currentAttemptSocket.onerror = (error) => {
            console.error(`TaskerHeader: WebSocket error for user ${tokenUserId}:`, error);
            if (socket === currentAttemptSocket) {
                socket = null;
            }
        };
    }

    function createToastContainer(containerId) {
        console.log(`TaskerHeader: Creating toast container with ID: ${containerId}`);
        let toastContainer = document.createElement('div');
        toastContainer.id = containerId;
        toastContainer.className = 'tasker-toast-container';
        document.body.appendChild(toastContainer);
        return toastContainer;
    }

    function showTaskerToast(message, type = 'info') { 
        console.log(`TaskerHeader: Showing toast. Type: ${type}, Message: ${message}`); // Added log
        const toastContainer = document.getElementById('tasker-toast-container') || createToastContainer('tasker-toast-container');
        let toast = document.createElement('div');
        toast.className = `tasker-toast ${type}`;
        toast.textContent = message;
        toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('show');
        }, 100);

        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => { if (toast.parentNode) toast.remove(); }, 500);
        }, 4500);
    }

    // --- Initialization ---
    async function initializeHeader() {
        console.log("TaskerHeader: Initializing header...");

        // For public pages without tokens, do minimal setup
        if (isPublicPage() && !localStorage.getItem('token')) {
            console.log("TaskerHeader: Public page and no token in localStorage, minimal setup.");
            // Ensure UI elements that depend on login state are correctly initialized for logged-out users
            updateHeaderProfileImage(null); // Show default profile image
            updateNotificationBadgeForTaskerHeader(0); // No notifications if not logged in
            updateMessageBadgeForTaskerHeader(0); // No messages if not logged in
            return;
        }

        // Attempt to fetch user profile (this will handle token validation and user data fetching)
        await fetchTaskerHeaderUserProfile();

        // Only proceed with full header setup if we have a valid token after profile fetch
        if (token) {
            console.log("TaskerHeader: Token exists after profile fetch, proceeding with full header setup.");
            fetchUnreadNotificationCountForTaskerHeader();
            fetchUnreadMessageCountForTaskerHeader(); // Added call
            // WebSocket connection is now handled within fetchTaskerHeaderUserProfile upon successful auth
        } else {
            console.log("TaskerHeader: No token after profile fetch attempt, limited header functionality.");
            if (!isPublicPage()) {
                console.log("TaskerHeader: Not a public page and no token. Attempting logout/redirect via handleTaskerHeaderLogout.");
                handleTaskerHeaderLogout(false); 
            }
        }
    }

    // --- WebSocket Setup and Event Handling ---
    function connectWebSocket() {
        if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
            console.log('TaskerHeader: WebSocket already open or connecting.');
            return;
        }
        if (!token) {
            console.log('TaskerHeader: No token, WebSocket connection not initiated.');
            return;
        }

        const wsUrl = API_BASE_URL.replace(/^http/, 'ws');
        socket = new WebSocket(`${wsUrl}?token=${token}`);

        socket.onopen = () => {
            console.log('TaskerHeader: WebSocket connection established.');
            // Optionally send a ping or initial message if your server expects it
            // socket.send(JSON.stringify({ type: 'client_ready', userId: currentUserForHeader?._id }));
        };

        socket.onmessage = (event) => {
            try {
                const message = JSON.parse(event.data);
                console.log('TaskerHeader: WebSocket message received:', message);

                if (message.type === 'new_notification') {
                    fetchNotifications(); // Refresh notifications list
                    updateUnreadNotificationCount(true); // Increment or re-fetch count
                    // Potentially show a toast/visual cue
                    showToast('New notification received!'); 
                } else if (message.type === 'notification_read' || message.type === 'all_notifications_read') {
                    fetchNotifications(); // Refresh notifications list
                    updateUnreadNotificationCount(); // Re-fetch count
                } else if (message.type === 'new_message') {
                    console.log('TaskerHeader: new_message received via WebSocket', message.data);
                    fetchUnreadMessageCount(); // Update the unread message count in the header
                    // If on messages.html, this event should also be handled there to update the UI.
                    // We can also emit a custom event for other scripts to listen to:
                    document.dispatchEvent(new CustomEvent('websocket_new_message', { detail: message.data }));
                    showToast(`New message from ${message.data?.sender?.firstName || 'a user'}!`);
                } else if (message.type === 'connection_confirmed') {
                    console.log('TaskerHeader: WebSocket connection confirmed by server:', message);
                    if (currentUserForHeader && message.userId !== currentUserForHeader._id) {
                        console.warn(`TaskerHeader: WebSocket user ID ${message.userId} does not match current user ${currentUserForHeader._id}. This might indicate an issue.`);
                        // Potentially re-authenticate or alert the user
                    }
                }
                // Add more event types as needed (e.g., for chat, order updates)

            } catch (error) {
                console.error('TaskerHeader: Error processing WebSocket message:', error);
            }
        };

        socket.onclose = (event) => {
            console.log(`TaskerHeader: WebSocket connection closed. Code: ${event.code}, Reason: ${event.reason}`);
            // Implement reconnection logic if desired
            // For example, try to reconnect after a delay
            // setTimeout(connectWebSocket, 5000); // Reconnect after 5 seconds
        };

        socket.onerror = (error) => {
            console.error('TaskerHeader: WebSocket error:', error);
            // Handle errors, possibly try to reconnect
        };
    }

    // --- Unread Counts --- 
    async function fetchUnreadMessageCount() {
        if (!token) return;
        try {
            const response = await fetch(`${API_BASE_URL}/api/messages/unread-count`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) {
                if (response.status === 401) handleAuthError("fetchUnreadMessageCount");
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            updateMessageCountUI(data.unreadCount);
        } catch (error) {
            console.error('TaskerHeader: Error fetching unread message count:', error);
        }
    }

    function updateMessageCountUI(count) {
        const messageCountBadge = document.getElementById('tasker-message-count-badge');
        if (taskerMessagesIcon) { // Check if the icon itself exists
            if (!messageCountBadge) {
                console.warn("TaskerHeader: Message count badge element ('tasker-message-count-badge') not found. Cannot update UI.");
                return;
            }
            if (count > 0) {
                messageCountBadge.textContent = count > 9 ? '9+' : count.toString();
                messageCountBadge.style.display = 'flex'; // Use flex for better centering if styled that way
                taskerMessagesIcon.classList.add('has-unread');
            } else {
                messageCountBadge.style.display = 'none';
                taskerMessagesIcon.classList.remove('has-unread');
            }
        } else {
            // console.warn("TaskerHeader: Tasker messages icon not found, cannot update message count UI.");
        }
    }

    async function initializeTaskerHeader() {
        console.log("TaskerHeader: Initializing...");
        if (isPublicPage() && !token) {
            console.log("TaskerHeader: Public page and no token, skipping profile fetch and WebSocket connection.");
            updateHeaderProfileImage(null); // Show default image or hide user-specific elements
            // Hide elements that should only be visible to logged-in users
            return;
        }

        if (!validateTokenConsistency()) {
            console.warn("TaskerHeader: Token inconsistency detected. Aborting initialization and redirecting to login.");
            // No need to call clearAllAuthData() here as validateTokenConsistency() already does it.
            if (!isPublicPage()) { // Avoid redirect loops if already on a public page like login
                window.location.href = '/login.html';
            }
            return;
        }
        
        if (token) {
            await fetchTaskerHeaderUserProfile();
            fetchNotifications();
            updateUnreadNotificationCount();
            fetchUnreadMessageCount(); // Fetch initial message count
            connectWebSocket(); // Initialize WebSocket connection
        } else {
            console.log("TaskerHeader: No token found. User is likely not logged in.");
            updateHeaderProfileImage(null); // Ensure UI reflects logged-out state
            // Hide elements that should only be visible to logged-in users
            // e.g., logout button, profile links, etc.
            if (!isPublicPage()) {
                console.log("TaskerHeader: Not a public page and no token, redirecting to login.");
                // window.location.href = '/login.html'; // Consider if this is too aggressive
            }
        }
        setupEventListeners();
    }

    // --- Global Click Listener to Close Dropdowns ---
    document.addEventListener('click', function(event) {
        // Close orders dropdown
        if (ordersDropdownMenu && ordersDropdownMenu.classList.contains('show') && 
            ordersDropdownTrigger && !ordersDropdownTrigger.contains(event.target) && 
            !ordersDropdownMenu.contains(event.target)) {
            ordersDropdownMenu.classList.remove('show');
            console.log("TaskerHeader: Clicked outside, closing orders dropdown.");
        }

        // Close notification dropdown
        if (notificationDropdown && notificationDropdown.classList.contains('show') && 
            notificationBellBtn && !notificationBellBtn.contains(event.target) && 
            !notificationDropdown.contains(event.target)) {
            notificationDropdown.classList.remove('show');
            console.log("TaskerHeader: Clicked outside, closing notification dropdown.");
        }
    });

    // Add listener for page visibility to refresh counts
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && token) {
            console.log("TaskerHeader: Page became visible, re-fetching notifications and messages count.");
            // Replaced fetchTaskerNotifications with fetchUnreadNotificationCountForTaskerHeader
            fetchUnreadNotificationCountForTaskerHeader(); 
            fetchUnreadMessageCountForTaskerHeader();
        }
    });

    // Initial call
    initializeHeader();
});