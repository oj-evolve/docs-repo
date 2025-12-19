 // ============================================
        // FIREBASE CONFIGURATION
        // ⚠️ REPLACE THIS WITH YOUR ACTUAL FIREBASE CONFIG
        // Get it from: Firebase Console → Project Settings → Your apps
        // ============================================
        const firebaseConfig = {
        apiKey: "AIzaSyBEsEMP3IuoYd03hR-0I0VuzH3f_roKGvY",
        authDomain: "doc-tracker-23128.firebaseapp.com",
        projectId: "doc-tracker-23128",
        storageBucket: "doc-tracker-23128.firebasestorage.app",
        messagingSenderId: "579109378818",
        appId: "1:579109378818:web:fc27efab9328a01a29c01b",
        measurementId: "G-Q0GFH1F5ZG"
};

        // Check if config is still default
        if (firebaseConfig.apiKey === "YOUR_ACTUAL_API_KEY_HERE") {
            console.error('%c⚠️ FIREBASE NOT CONFIGURED!', 'color: red; font-size: 20px; font-weight: bold;');
            console.error('%cPlease replace the firebaseConfig with your actual Firebase credentials', 'color: red; font-size: 14px;');
            console.error('%cGet them from: Firebase Console → Project Settings → Your apps', 'color: orange;');
        }

        // Log current domain for debugging
        console.log('%c📍 Current Domain:', 'color: blue; font-weight: bold;', window.location.hostname);
        console.log('%c💡 Add this domain to Firebase Console → Authentication → Settings → Authorized domains', 'color: orange;');

        // Initialize Firebase
        firebase.initializeApp(firebaseConfig);
        const auth = firebase.auth();
        const db = firebase.firestore();

        // ============================================
        // STATE
        // ============================================
        let currentUser = null;
        let allDocuments = [];
        let filteredDocuments = [];
        let searchHistory = JSON.parse(localStorage.getItem('searchHistory')) || [];
        let isSignUp = false;

        // ============================================
        // DOM ELEMENTS
        // ============================================
        const loginBtn = document.getElementById('loginBtn');
        const authModal = document.getElementById('authModal');
        const addDocModal = document.getElementById('addDocModal');
        const dashboard = document.getElementById('dashboard');
        const userInfo = document.getElementById('userInfo');
        const authForm = document.getElementById('authForm');
        const authToggle = document.getElementById('authToggle');
        const searchInput = document.getElementById('searchInput');
        const searchBtn = document.getElementById('searchBtn');
        const departmentFilter = document.getElementById('departmentFilter');
        const dateFilter = document.getElementById('dateFilter');
        const clearFilters = document.getElementById('clearFilters');
        const addDocBtn = document.getElementById('addDocBtn');
        const addDocForm = document.getElementById('addDocForm');
        const cancelAddDoc = document.getElementById('cancelAddDoc');
        const documentsContainer = document.getElementById('documentsContainer');
        const departmentTabs = document.getElementById('departmentTabs');
        const searchHistoryEl = document.getElementById('searchHistory');

        // Social auth buttons
        const googleAuthBtn = document.getElementById('googleAuthBtn');
        const githubAuthBtn = document.getElementById('githubAuthBtn');
        const facebookAuthBtn = document.getElementById('facebookAuthBtn');
        const twitterAuthBtn = document.getElementById('twitterAuthBtn');

        // ============================================
        // AUTH FUNCTIONS
        // ============================================
        
        // Monitor auth state
        auth.onAuthStateChanged((user) => {
            currentUser = user;
            if (user) {
                showDashboard();
                loadDocuments();
            } else {
                hideDashboard();
            }
        });

        // Email/Password Sign In
        authForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('authEmail').value;
            const password = document.getElementById('authPassword').value;

            try {
                if (isSignUp) {
                    await auth.createUserWithEmailAndPassword(email, password);
                    showMessage('Account created successfully!', 'success');
                } else {
                    await auth.signInWithEmailAndPassword(email, password);
                    showMessage('Signed in successfully!', 'success');
                }
                authModal.classList.remove('active');
            } catch (error) {
                showMessage(error.message, 'error');
            }
        });

        // Toggle Sign In / Sign Up
        authToggle.addEventListener('click', (e) => {
            e.preventDefault();
            isSignUp = !isSignUp;
            if (isSignUp) {
                document.getElementById('authTitle').textContent = 'Create Account';
                document.getElementById('authSubtitle').textContent = 'Sign up to get started';
                document.getElementById('authSubmitBtn').textContent = 'Sign Up';
                document.getElementById('authToggleText').textContent = 'Already have an account?';
                authToggle.textContent = 'Sign In';
            } else {
                document.getElementById('authTitle').textContent = 'Welcome Back';
                document.getElementById('authSubtitle').textContent = 'Sign in to access your documents';
                document.getElementById('authSubmitBtn').textContent = 'Sign In';
                document.getElementById('authToggleText').textContent = "Don't have an account?";
                authToggle.textContent = 'Sign Up';
            }
        });

        // Social Authentication
        googleAuthBtn.addEventListener('click', () => socialAuth(new firebase.auth.GoogleAuthProvider()));
        githubAuthBtn.addEventListener('click', () => socialAuth(new firebase.auth.GithubAuthProvider()));
        facebookAuthBtn.addEventListener('click', () => socialAuth(new firebase.auth.FacebookAuthProvider()));
        twitterAuthBtn.addEventListener('click', () => socialAuth(new firebase.auth.TwitterAuthProvider()));

        async function socialAuth(provider) {
            try {
                await auth.signInWithPopup(provider);
                authModal.classList.remove('active');
                showMessage('Signed in successfully!', 'success');
            } catch (error) {
                showMessage(error.message, 'error');
            }
        }

        // Sign Out
        function signOut() {
            auth.signOut();
            showMessage('Signed out successfully!', 'success');
        }

        // Show/Hide Dashboard
        function showDashboard() {
            dashboard.classList.add('active');
            userInfo.innerHTML = `
                <span>${currentUser.email}</span>
                <button class="btn btn-secondary" onclick="signOut()">Sign Out</button>
            `;
        }

        function hideDashboard() {
            dashboard.classList.remove('active');
            userInfo.innerHTML = `
                <button class="btn btn-primary" id="loginBtn">Login / Sign Up</button>
            `;
            document.getElementById('loginBtn').addEventListener('click', () => {
                authModal.classList.add('active');
            });
        }

        // ============================================
        // DOCUMENT FUNCTIONS
        // ============================================
        
        // Load all documents
        async function loadDocuments() {
            try {
                documentsContainer.innerHTML = '<div class="loading">Loading documents...</div>';
                const snapshot = await db.collection('documents').orderBy('createdAt', 'desc').get();
                allDocuments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                filteredDocuments = [...allDocuments];
                renderDocuments();
            } catch (error) {
                console.error('Error loading documents:', error);
                documentsContainer.innerHTML = '<div class="error-message">Error loading documents</div>';
            }
        }

        // Add document
        addDocForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const docData = {
                title: document.getElementById('docTitle').value,
                link: document.getElementById('docLink').value,
                keywords: document.getElementById('docKeywords').value.split(',').map(k => k.trim().toLowerCase()),
                department: document.getElementById('docDepartment').value,
                createdBy: currentUser.email,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                userId: currentUser.uid
            };

            try {
                await db.collection('documents').add(docData);
                showMessage('Document added successfully!', 'success');
                addDocModal.classList.remove('active');
                addDocForm.reset();
                loadDocuments();
            } catch (error) {
                showMessage('Error adding document: ' + error.message, 'error');
            }
        });

        // Render documents
        function renderDocuments() {
            if (filteredDocuments.length === 0) {
                documentsContainer.innerHTML = `
                    <div class="empty-state">
                        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                        </svg>
                        <h3>No documents found</h3>
                        <p>Try adjusting your search or filters</p>
                    </div>
                `;
                return;
            }

            const html = `
                <div class="documents-grid">
                    ${filteredDocuments.map(doc => `
                        <div class="document-card">
                            <div class="document-header">
                                <div>
                                    <div class="document-title">${escapeHtml(doc.title)}</div>
                                    <div class="document-meta">
                                        By: ${escapeHtml(doc.createdBy)}<br>
                                        ${doc.createdAt ? new Date(doc.createdAt.toDate()).toLocaleDateString() : 'Just now'}
                                    </div>
                                </div>
                                <span class="department-badge">${doc.department}</span>
                            </div>
                            <div class="keywords">
                                ${doc.keywords.map(kw => `<span class="keyword-tag">${escapeHtml(kw)}</span>`).join('')}
                            </div>
                            <a href="${doc.link}" target="_blank" class="document-link">Open Document →</a>
                        </div>
                    `).join('')}
                </div>
            `;
            documentsContainer.innerHTML = html;
        }

        // Search function with AJAX-like debouncing
        let searchTimeout;
        searchInput.addEventListener('input', () => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                performSearch();
            }, 300); // Debounce 300ms
        });

        searchBtn.addEventListener('click', performSearch);

        function performSearch() {
            const query = searchInput.value.toLowerCase().trim();
            
            if (query) {
                addToSearchHistory(query);
            }

            filteredDocuments = allDocuments.filter(doc => {
                const matchesSearch = !query || 
                    doc.title.toLowerCase().includes(query) ||
                    doc.keywords.some(kw => kw.includes(query)) ||
                    doc.department.toLowerCase().includes(query) ||
                    doc.createdBy.toLowerCase().includes(query);

                const matchesDept = !departmentFilter.value || doc.department === departmentFilter.value;
                
                const matchesDate = !dateFilter.value || filterByDate(doc.createdAt, dateFilter.value);

                return matchesSearch && matchesDept && matchesDate;
            });

            renderDocuments();
        }

        // Date filtering
        function filterByDate(timestamp, filter) {
            if (!timestamp) return true;
            const docDate = timestamp.toDate();
            const now = new Date();
            
            switch(filter) {
                case 'today':
                    return docDate.toDateString() === now.toDateString();
                case 'week':
                    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
                    return docDate >= weekAgo;
                case 'month':
                    const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);
                    return docDate >= monthAgo;
                default:
                    return true;
            }
        }

        // Search history
        function addToSearchHistory(query) {
            if (!searchHistory.includes(query)) {
                searchHistory.unshift(query);
                searchHistory = searchHistory.slice(0, 10); // Keep last 10
                localStorage.setItem('searchHistory', JSON.stringify(searchHistory));
                renderSearchHistory();
            }
        }

        function renderSearchHistory() {
            if (searchHistory.length === 0) {
                searchHistoryEl.innerHTML = '';
                return;
            }

            searchHistoryEl.innerHTML = `
                <div style="color: #999; font-size: 0.875rem; margin-bottom: 0.5rem;">Recent searches:</div>
                ${searchHistory.map(item => `
                    <span class="history-item" onclick="searchFromHistory('${item}')">${escapeHtml(item)}</span>
                `).join('')}
            `;
        }

        window.searchFromHistory = function(query) {
            searchInput.value = query;
            performSearch();
        };

        // Department tabs
        departmentTabs.addEventListener('click', (e) => {
            if (e.target.classList.contains('tab')) {
                document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                e.target.classList.add('active');
                
                const dept = e.target.dataset.dept;
                if (dept === 'all') {
                    filteredDocuments = [...allDocuments];
                } else {
                    filteredDocuments = allDocuments.filter(doc => doc.department === dept);
                }
                renderDocuments();
            }
        });

        // Filters
        departmentFilter.addEventListener('change', performSearch);
        dateFilter.addEventListener('change', performSearch);

        clearFilters.addEventListener('click', () => {
            searchInput.value = '';
            departmentFilter.value = '';
            dateFilter.value = '';
            filteredDocuments = [...allDocuments];
            renderDocuments();
        });

        // ============================================
        // UI FUNCTIONS
        // ============================================
        
        loginBtn.addEventListener('click', () => {
            authModal.classList.add('active');
        });

        addDocBtn.addEventListener('click', () => {
            addDocModal.classList.add('active');
        });

        cancelAddDoc.addEventListener('click', () => {
            addDocModal.classList.remove('active');
            addDocForm.reset();
        });

        // Close modals on outside click
        authModal.addEventListener('click', (e) => {
            if (e.target === authModal) {
                authModal.classList.remove('active');
            }
        });

        addDocModal.addEventListener('click', (e) => {
            if (e.target === addDocModal) {
                addDocModal.classList.remove('active');
            }
        });

        // Show messages
        function showMessage(message, type) {
            const div = document.createElement('div');
            div.className = type === 'error' ? 'error-message' : 'success-message';
            div.textContent = message;
            div.style.position = 'fixed';
            div.style.top = '20px';
            div.style.right = '20px';
            div.style.zIndex = '10000';
            div.style.maxWidth = '400px';
            document.body.appendChild(div);
            
            setTimeout(() => {
                div.remove();
            }, 3000);
        }

        // Escape HTML
        function escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        }

        // ============================================
        // INITIALIZE
        // ============================================
        renderSearchHistory();

        // Firestore indexes info
        console.log(`
%c📚 Document Repository Setup Instructions

%c1. Firebase Configuration:
   Replace the firebaseConfig object with your Firebase credentials

%c2. Enable Authentication:
   - Go to Firebase Console → Authentication → Sign-in method
   - Enable: Email/Password, Google, GitHub, Facebook, Twitter

%c3. Create Firestore Database:
   - Go to Firebase Console → Firestore Database
   - Click "Create database" → Start in test mode

%c4. Set Firestore Rules:
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /documents/{docId} {
         allow read: if request.auth != null;
         allow write: if request.auth != null;
       }
     }
   }

%c5. Create Firestore Indexes:
   The app will prompt you to create indexes when needed.
   Click the links in the console to auto-create them.

%c6. Common Indexes Needed:
   Collection: documents
   - createdAt (Descending)
   - department (Ascending), createdAt (Descending)
   - keywords (Array), createdAt (Descending)

%c✅ All features implemented:
   ✓ User Sign Up/Sign In (Email & Social)
   ✓ Add documents with metadata
   ✓ View documents by department
   ✓ Search by title, keyword, department, user
   ✓ Search history cache
   ✓ AJAX-style search with debouncing
   ✓ Date filtering
   ✓ Firestore indexing ready
        `,
        'color: #667eea; font-size: 16px; font-weight: bold;',
        'color: #2c3e50; font-weight: bold;',
        'color: #2c3e50; font-weight: bold;',
        'color: #2c3e50; font-weight: bold;',
        'color: #27ae60; font-family: monospace; background: #f4f4f4; padding: 10px;',
        'color: #2c3e50; font-weight: bold;',
        'color: #2c3e50;',
        'color: #27ae60; font-weight: bold;'
        );