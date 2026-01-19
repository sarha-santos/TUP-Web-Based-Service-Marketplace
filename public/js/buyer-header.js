// public/js/buyer-header.js
// (Content is identical to the previous full version of buyer-header.js I provided.
//  No changes are needed in this file for the z-index fix, as that's a CSS concern
//  and the JS already correctly appends the dropdown to its wrapper.)
document.addEventListener('DOMContentLoaded', function () {
    const API_BASE_URL = 'http://localhost:3001';
    const token = localStorage.getItem('token');

    const buyerHeaderProfileImgDesktop = document.getElementById('header-profile-img-desktop');
    const buyerHeaderProfileImgMobile = document.getElementById('header-profile-img-mobile'); 

    const notificationBellBtn = document.querySelector('.main-header .desktop-nav-icons a[aria-label="Notifications"]');
    let notificationDropdown = null;
    
    let currentUserForBuyerHeader = null; 
    let socketBuyer; // WebSocket instance for buyer header

    if (!notificationBellBtn) {
        console.warn("BuyerHeader: Notification bell button (a[aria-label='Notifications']) not found.");
    }

    function sanitizeBuyerImageUrl(url, isFallback = false, defaultImg = 'images/default-avatar.png') {
        if (isFallback || !url || typeof url !== 'string' || url.trim() === "") return defaultImg;
        if (url.startsWith('http')) return url;
        if (url.startsWith('/')) return `${API_BASE_URL}${url}`;
        return `${API_BASE_URL}/${url}`;
    }

    function updateBuyerHeaderProfileImages(profileData) {
        const defaultImgPath = sanitizeBuyerImageUrl(null, true);
        let profileUrl = defaultImgPath;

        if (profileData && profileData.profilePictureUrl && profileData.profilePictureUrl.trim() !== "") {
            profileUrl = sanitizeBuyerImageUrl(profileData.profilePictureUrl);
        }

        if (buyerHeaderProfileImgDesktop) {
            buyerHeaderProfileImgDesktop.src = profileUrl;
            buyerHeaderProfileImgDesktop.alt = (profileData?.firstName || 'User') + "'s Profile";
            buyerHeaderProfileImgDesktop.onerror = function() { this.onerror=null; this.src=defaultImgPath; this.alt='Profile'; };
        }
        if (buyerHeaderProfileImgMobile) {
            buyerHeaderProfileImgMobile.src = profileUrl;
            buyerHeaderProfileImgMobile.alt = (profileData?.firstName || 'User') + "'s Profile";
            buyerHeaderProfileImgMobile.onerror = function() { this.onerror=null; this.src=defaultImgPath; this.alt='Profile'; };
        }
    }
    
    async function fetchBuyerHeaderUserProfile() {
        if (!token) {
            if (!window.location.pathname.endsWith('login.html') && !window.location.pathname.endsWith('signup.html')) {
                // window.location.href = 'login.html'; 
            }
            return null;
        }
        try {
            const response = await fetch(`${API_BASE_URL}/api/users/profile`, { headers: { 'Authorization': `Bearer ${token}` }});
            if (!response.ok) { 
                if ((response.status === 401 || response.status === 403) && !window.location.pathname.endsWith('login.html')) { 
                    await handleBuyerHeaderLogout(false); 
                }
                return null; 
            }
            const freshUser = await response.json();
            if (freshUser && freshUser._id) { 
                localStorage.setItem('user', JSON.stringify(freshUser)); 
                currentUserForBuyerHeader = freshUser; 
                updateBuyerHeaderProfileImages(currentUserForBuyerHeader);
                if (typeof window.updateUserProfileIcons === 'function') {
                    window.updateUserProfileIcons();
                }
                return freshUser;
            } else { await handleBuyerHeaderLogout(false); }
            return null;
        } catch (error) { 
            console.error("Buyer Header Profile Fetch Error:", error); 
            if (!window.location.pathname.endsWith('login.html')) {
                 await handleBuyerHeaderLogout(false); 
            }
            return null;
        }
    }

    async function handleBuyerHeaderLogout(callApi = true) {
        console.log("handleBuyerHeaderLogout called from buyer-header script. Call API:", callApi);
        if (callApi) {
            const currentTokenOnLogout = localStorage.getItem('token');
            if (currentTokenOnLogout && API_BASE_URL) {
                try {
                    await fetch(`${API_BASE_URL}/api/auth/logout`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${currentTokenOnLogout}` }
                    });
                } catch (error) { console.error("Error calling backend logout API from buyer-header:", error); }
            }
        }
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        currentUserForBuyerHeader = null;
        const publicPages = ['login.html', 'signup.html', 'signup-step2.html', 'index.html', ''];
        const currentPathFile = window.location.pathname.substring(window.location.pathname.lastIndexOf('/') + 1) || 'index.html'; 
        
        if (!publicPages.includes(currentPathFile) && !window.location.pathname.startsWith('/service-detail.html')) {
            window.location.href = 'login.html';
        } else { updateBuyerHeaderProfileImages(null); }
    }
    window.handleBuyerHeaderLogout = handleBuyerHeaderLogout; 

    async function fetchUnreadNotificationCountForBuyerHeader() {
        if (!token || !notificationBellBtn) return;
        try {
            const response = await fetch(`${API_BASE_URL}/api/notifications/unread-count`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) { console.error('BuyerHeader: Failed unread count, status:', response.status); updateNotificationBadgeForBuyerHeader(0); return; }
            const data = await response.json();
            updateNotificationBadgeForBuyerHeader(data.unreadCount);
        } catch (error) { console.error('BuyerHeader: Error fetching unread count:', error); updateNotificationBadgeForBuyerHeader(0); }
    }

    function updateNotificationBadgeForBuyerHeader(count) {
        if (!notificationBellBtn) return;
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

    async function fetchAndDisplayNotificationsForBuyerHeader() {
        if (!token) return;
        if (!notificationBellBtn) { console.error("BuyerHeader: Bell button not found."); return; }

        if (!notificationDropdown) {
            notificationDropdown = document.createElement('div');
            notificationDropdown.className = 'dropdown-menu header-dropdown notification-dropdown';
            let wrapper = notificationBellBtn.closest('.header-icon-dropdown-wrapper');
            if (!wrapper) { 
                wrapper = notificationBellBtn.closest('.desktop-nav-icons') || notificationBellBtn.parentNode;
                if (wrapper && getComputedStyle(wrapper).position === 'static') {
                    wrapper.style.position = 'relative'; 
                }
            }
            if (wrapper) { wrapper.appendChild(notificationDropdown); } 
            else { console.error("BuyerHeader: Could not find suitable wrapper for notification dropdown."); return; }
        }
        notificationDropdown.innerHTML = '<div class="dropdown-item">Loading...</div>';
        notificationDropdown.classList.add('show');
        try {
            const response = await fetch(`${API_BASE_URL}/api/notifications?limit=5`, { headers: { 'Authorization': `Bearer ${token}` }});
            if (!response.ok) { 
                const errorText = await response.text();
                throw new Error(`Failed to fetch notifications. Status: ${response.status}. ${errorText}`); 
            }
            const data = await response.json();
            renderNotificationDropdownForBuyerHeader(data.notifications || [], data.unreadCount || 0);
            updateNotificationBadgeForBuyerHeader(data.unreadCount || 0);
        } catch (error) { 
            console.error('BuyerHeader: Error fetching/displaying notifications:', error);
            if (notificationDropdown) {
                notificationDropdown.innerHTML = '<div class="dropdown-item no-notifications">Could not load.</div>';
                if(!notificationDropdown.classList.contains('show')) {
                   notificationDropdown.classList.add('show');
                }
            }
        }
    }

    function renderNotificationDropdownForBuyerHeader(notifications = [], unreadCount = 0) {
        if (!notificationDropdown) return;
        notificationDropdown.innerHTML = ''; 
        const header = document.createElement('div');
        header.className = 'notification-dropdown-header';
        header.innerHTML = `<span>Notifications</span> ${unreadCount > 0 ? `<a href="#" class="mark-all-read-link">Mark all as read</a>` : ''}`;
        notificationDropdown.appendChild(header);
        if (notifications.length === 0) {
            const noNotifItem = document.createElement('div');
            noNotifItem.className = 'dropdown-item no-notifications';
            noNotifItem.textContent = 'No new notifications.';
            notificationDropdown.appendChild(noNotifItem);
        } else {
            notifications.forEach(notif => {
                const item = document.createElement('a');
                item.href = notif.link || '#_';
                item.className = 'dropdown-item notification-item';
                if (!notif.isRead) item.classList.add('unread');
                item.dataset.id = notif._id; 
                item.innerHTML = `
                    <div class="notification-item-content">
                        <strong class="notification-title">${notif.title || 'Notification'}</strong>
                        <p class="notification-message">${notif.message || '...'}</p>
                        <small class="notification-time">${new Date(notif.createdAt).toLocaleString()}</small>
                    </div>
                    ${!notif.isRead ? '<span class="unread-dot" aria-label="Unread"></span>' : ''}
                `;
                item.addEventListener('click', async function(event) {
                    if (this.getAttribute('href') === '#_') event.preventDefault(); 
                    if (!notif.isRead) {
                        await markNotificationAsReadForBuyerHeader(notif._id);
                        this.classList.remove('unread');
                        const unreadDot = this.querySelector('.unread-dot');
                        if (unreadDot) unreadDot.remove();
                        fetchUnreadNotificationCountForBuyerHeader(); 
                    }
                });
                notificationDropdown.appendChild(item);
            });
        }
        const footer = document.createElement('a');
        footer.href = "all-notifications.html"; 
        footer.className = "notification-dropdown-footer";
        footer.textContent = "View all notifications";
        notificationDropdown.appendChild(footer);
        const markAllReadLink = notificationDropdown.querySelector('.mark-all-read-link');
        if (markAllReadLink) {
            markAllReadLink.addEventListener('click', async (e) => {
                e.preventDefault(); e.stopPropagation();
                await markAllNotificationsAsReadForBuyerHeader();
            });
        }
    }

    async function markNotificationAsReadForBuyerHeader(notificationId) { 
        if (!token) return;
        try {
            await fetch(`${API_BASE_URL}/api/notifications/mark-read/${notificationId}`, {
                method: 'PUT', headers: { 'Authorization': `Bearer ${token}` }
            });
        } catch (error) { console.error('BuyerHeader: Error marking notification as read:', error); }
    }
    async function markAllNotificationsAsReadForBuyerHeader() { 
        if (!token) return;
        try {
            const response = await fetch(`${API_BASE_URL}/api/notifications/mark-all-read`, {
                method: 'PUT', headers: { 'Authorization': `Bearer ${token}` }
            });
            if(response.ok){ fetchAndDisplayNotificationsForBuyerHeader(); } 
            else { console.error("BuyerHeader: Failed to mark all as read, status:", response.status); }
        } catch (error) { console.error('BuyerHeader: Error marking all as read:', error); }
    }

    function toggleNotificationDropdownForBuyerHeader(forceShow) {
        if (typeof forceShow === 'boolean') { 
            if (forceShow) {
                if (!notificationDropdown || !notificationDropdown.classList.contains('show')) {
                    fetchAndDisplayNotificationsForBuyerHeader(); 
                }
            } else { if (notificationDropdown) notificationDropdown.classList.remove('show'); }
        } else { 
            if (!notificationDropdown || !notificationDropdown.classList.contains('show')) {
                fetchAndDisplayNotificationsForBuyerHeader(); 
            } else { notificationDropdown.classList.remove('show'); }
        }
    }
    
    if (notificationBellBtn) {
        notificationBellBtn.addEventListener('click', (e) => {
            e.preventDefault(); e.stopPropagation();
            toggleNotificationDropdownForBuyerHeader(); 
        });
    }

    document.addEventListener('click', function (event) {
        if (notificationDropdown && notificationDropdown.classList.contains('show') &&
            notificationBellBtn && !notificationBellBtn.contains(event.target) &&
            !notificationDropdown.contains(event.target)) {
            toggleNotificationDropdownForBuyerHeader(false);
        }
    });
    document.addEventListener('keydown', function (event) {
        if (event.key === "Escape") {
            if (notificationDropdown && notificationDropdown.classList.contains('show')) {
                toggleNotificationDropdownForBuyerHeader(false);
            }
        }
    });

    // --- WebSocket Setup and Event Handling ---
    function connectBuyerWebSocket() {
        if (socketBuyer && (socketBuyer.readyState === WebSocket.OPEN || socketBuyer.readyState === WebSocket.CONNECTING)) {
            console.log('BuyerHeader: WebSocket already open or connecting.');
            return;
        }
        if (!token) {
            console.log('BuyerHeader: No token, WebSocket connection not initiated.');
            return;
        }

        const wsUrl = API_BASE_URL.replace(/^http/, 'ws');
        socketBuyer = new WebSocket(`${wsUrl}?token=${token}`);

        socketBuyer.onopen = () => {
            console.log('BuyerHeader: WebSocket connection established.');
        };

        socketBuyer.onmessage = (event) => {
            try {
                const message = JSON.parse(event.data);
                console.log('BuyerHeader: WebSocket message received:', message);

                if (message.type === 'new_notification') {
                    fetchAndDisplayNotificationsForBuyerHeader(); 
                    fetchUnreadNotificationCountForBuyerHeader();
                    // showBuyerToast('New notification received!'); // Assuming a showBuyerToast exists
                } else if (message.type === 'notification_read' || message.type === 'all_notifications_read') {
                    fetchAndDisplayNotificationsForBuyerHeader();
                    fetchUnreadNotificationCountForBuyerHeader();
                } else if (message.type === 'new_message') {
                    console.log('BuyerHeader: new_message received via WebSocket', message.data);
                    fetchUnreadMessageCount(); // Update the unread message count in the header
                    // Dispatch a custom event for other scripts (e.g., messages.js) to listen to
                    document.dispatchEvent(new CustomEvent('websocket_new_message', { detail: message.data }));
                    // showBuyerToast(`New message from ${message.data?.sender?.firstName || 'a user'}!`);
                } else if (message.type === 'connection_confirmed') {
                    console.log('BuyerHeader: WebSocket connection confirmed by server:', message);
                    if (currentUserForBuyerHeader && message.userId !== currentUserForBuyerHeader._id) {
                        console.warn(`BuyerHeader: WebSocket user ID ${message.userId} does not match current user ${currentUserForBuyerHeader._id}.`);
                    }
                }

            } catch (error) {
                console.error('BuyerHeader: Error processing WebSocket message:', error);
            }
        };

        socketBuyer.onclose = (event) => {
            console.log(`BuyerHeader: WebSocket connection closed. Code: ${event.code}, Reason: ${event.reason}`);
            // setTimeout(connectBuyerWebSocket, 5000); // Optional: Reconnect after 5 seconds
        };

        socketBuyer.onerror = (error) => {
            console.error('BuyerHeader: WebSocket error:', error);
        };
    }

    // --- Unread Message Count ---
    async function fetchUnreadMessageCount() {
        if (!token) return;
        try {
            const response = await fetch(`${API_BASE_URL}/api/messages/unread-count`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) {
                if (response.status === 401) {
                    // Potentially call a shared auth error handler if you have one
                    console.error('BuyerHeader: Auth error fetching unread message count');
                    await handleBuyerHeaderLogout(false); // Example: logout if unauthorized
                }
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            updateMessageCountUI(data.unreadCount);
        } catch (error) {
            console.error('BuyerHeader: Error fetching unread message count:', error);
        }
    }

    function updateMessageCountUI(count) {
        const messageIcon = document.querySelector('.main-header .desktop-nav-icons a[aria-label="Messages"]');
        if (!messageIcon) {
            // console.warn("BuyerHeader: Message icon not found. Cannot update UI.");
            return;
        }
        let badge = messageIcon.querySelector('.message-count-badge'); // Use a specific class for message badge

        if (count > 0) {
            if (!badge) {
                badge = document.createElement('span');
                badge.className = 'message-count-badge notification-badge'; // Reuse notification-badge styling or create new
                // Adjust positioning if necessary, similar to notification badge
                messageIcon.style.position = 'relative'; 
                messageIcon.appendChild(badge);
            }
            badge.textContent = count > 9 ? '9+' : count.toString();
            badge.style.display = 'flex';
        } else {
            if (badge) {
                badge.style.display = 'none'; // Or badge.remove() if you prefer to remove it
            }
        }
    }

    async function initializeBuyerHeader() {
        console.log("BuyerHeader: Initializing...");
        const user = await fetchBuyerHeaderUserProfile();
        if (user) {
            fetchUnreadNotificationCountForBuyerHeader();
            fetchAndDisplayNotificationsForBuyerHeader(); // Initial fetch
            fetchUnreadMessageCount(); // Fetch initial message count
            connectBuyerWebSocket(); // Initialize WebSocket connection
        } else {
            console.log("BuyerHeader: No user found, limited initialization.");
            updateBuyerHeaderProfileImages(null); // Ensure UI reflects logged-out state
        }
        setupBuyerEventListeners();
    }

    // Added function to fetch unread message count
    async function fetchUnreadMessageCountForBuyerHeader() {
        if (!token) return;
        try {
            const response = await fetch(`${API_BASE_URL}/api/messages/unread-count`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) { 
                console.error('BuyerHeader: Failed to fetch unread message count, status:', response.status); 
                updateMessageBadgeForBuyerHeader(0); // Assume 0 on error
                return; 
            }
            const data = await response.json();
            updateMessageBadgeForBuyerHeader(data.unreadCount);
        } catch (error) { 
            console.error('BuyerHeader: Error fetching unread message count:', error); 
            updateMessageBadgeForBuyerHeader(0); // Assume 0 on error
        }
    }

    // Added function to update message badge (similar to notification badge)
    function updateMessageBadgeForBuyerHeader(count) {
        // Assuming you have an element for messages, e.g., an envelope icon
        const messageIconBtn = document.querySelector('.main-header .desktop-nav-icons a[aria-label="Messages"]'); // Adjust selector as needed
        if (!messageIconBtn) {
            console.warn("BuyerHeader: Message icon button not found for badge.");
            return;
        }
        let badge = messageIconBtn.querySelector('.message-badge');
        if (count > 0) {
            if (!badge) {
                badge = document.createElement('span');
                badge.className = 'message-badge notification-badge'; // Reuse styling if appropriate
                messageIconBtn.style.position = 'relative'; 
                messageIconBtn.appendChild(badge);
            }
            badge.textContent = count > 9 ? '9+' : count;
        } else {
            if (badge) badge.remove();
        }
    }

    if (token) { initializeBuyerHeader(); } 
    else {
        updateBuyerHeaderProfileImages(null); 
        const publicPages = ['login.html', 'signup.html', 'signup-step2.html', 'index.html', ''];
        const currentPathFile = window.location.pathname.substring(window.location.pathname.lastIndexOf('/') + 1) || 'index.html';
        if (!publicPages.includes(currentPathFile) && !window.location.pathname.startsWith('/service-detail.html')) {
            window.location.href = 'login.html';
        }
    }
    
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            const currentToken = localStorage.getItem('token'); 
            if (currentToken) { 
                fetchUnreadNotificationCountForBuyerHeader(); 
                fetchUnreadMessageCountForBuyerHeader(); // Added call
            }
        }
    });
});