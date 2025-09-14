/**
 * UI Utilities for FinNews Hub
 * Handles UI interactions, DOM manipulation, and visual effects
 */
class UiService {
  constructor() {
    // Theme management
    this.currentTheme = localStorage.getItem('theme') || 'light';
    this.applyTheme(this.currentTheme);
    
    // View preferences
    this.currentView = localStorage.getItem('view') || 'card';
    
    // Modal management
    this.activeModal = null;
  }

  /**
   * Initialize UI event listeners
   */
  init() {
    // Theme toggle
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', () => this.toggleTheme());
    }
    
    // Filter dropdown
    const filterBtn = document.getElementById('filter-btn');
    const filterContent = document.getElementById('filter-content');
    if (filterBtn && filterContent) {
      filterBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        filterContent.classList.toggle('active');
      });
      
      // Close filter dropdown when clicking outside
      document.addEventListener('click', (e) => {
        if (!filterContent.contains(e.target) && e.target !== filterBtn) {
          filterContent.classList.remove('active');
        }
      });
    }
    
    // View toggle
    const viewBtns = document.querySelectorAll('.view-btn');
    if (viewBtns.length) {
      viewBtns.forEach(btn => {
        if (btn.dataset.view === this.currentView) {
          btn.classList.add('active');
        }
        
        btn.addEventListener('click', () => {
          viewBtns.forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.setView(btn.dataset.view);
        });
      });
    }
    
    // Modal close buttons
    const closeModalBtns = document.querySelectorAll('.close-modal');
    if (closeModalBtns.length) {
      closeModalBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          this.closeModal();
        });
      });
    }
    
    // Settings link
    const settingsLink = document.getElementById('settings-link');
    if (settingsLink) {
      settingsLink.addEventListener('click', (e) => {
        e.preventDefault();
        this.openModal('settings-modal');
      });
    }
    
    // About link
    const aboutLink = document.getElementById('about-link');
    if (aboutLink) {
      aboutLink.addEventListener('click', (e) => {
        e.preventDefault();
        this.openModal('about-modal');
      });
    }
    
    // Settings form
    const saveSettingsBtn = document.getElementById('save-settings');
    if (saveSettingsBtn) {
      saveSettingsBtn.addEventListener('click', () => {
        this.saveSettings();
      });
    }
    
    const resetSettingsBtn = document.getElementById('reset-settings');
    if (resetSettingsBtn) {
      resetSettingsBtn.addEventListener('click', () => {
        this.resetSettings();
      });
    }
    
    // Apply current view
    this.applyView();
  }

  /**
   * Toggle between light and dark theme
   */
  toggleTheme() {
    const newTheme = this.currentTheme === 'light' ? 'dark' : 'light';
    this.applyTheme(newTheme);
    this.currentTheme = newTheme;
    localStorage.setItem('theme', newTheme);
    
    // Update theme select in settings
    const themeSelect = document.getElementById('theme-select');
    if (themeSelect) {
      themeSelect.value = newTheme;
    }
  }

  /**
   * Apply theme to the document
   * @param {string} theme - 'light' or 'dark'
   */
  applyTheme(theme) {
    if (theme === 'dark') {
      document.body.classList.add('dark-mode');
      document.body.classList.remove('light-mode');
      
      // Update theme toggle icon
      const themeIcon = document.querySelector('#theme-toggle-btn i');
      if (themeIcon) {
        themeIcon.className = 'fas fa-sun';
      }
    } else {
      document.body.classList.add('light-mode');
      document.body.classList.remove('dark-mode');
      
      // Update theme toggle icon
      const themeIcon = document.querySelector('#theme-toggle-btn i');
      if (themeIcon) {
        themeIcon.className = 'fas fa-moon';
      }
    }
  }

  /**
   * Set the current view (card or list)
   * @param {string} view - 'card' or 'list'
   */
  setView(view) {
    this.currentView = view;
    localStorage.setItem('view', view);
    this.applyView();
  }

  /**
   * Apply the current view to the news container
   */
  applyView() {
    const newsContainer = document.getElementById('news-container');
    if (!newsContainer) return;
    
    if (this.currentView === 'list') {
      newsContainer.classList.remove('card-view');
      newsContainer.classList.add('list-view');
    } else {
      newsContainer.classList.add('card-view');
      newsContainer.classList.remove('list-view');
    }
  }

  /**
   * Open a modal by ID
   * @param {string} modalId - ID of the modal to open
   */
  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    
    // Close any active modal first
    if (this.activeModal) {
      this.closeModal();
    }
    
    modal.classList.add('active');
    this.activeModal = modal;
    
    // Prevent body scrolling
    document.body.style.overflow = 'hidden';
  }

  /**
   * Close the currently active modal
   */
  closeModal() {
    if (!this.activeModal) return;
    
    this.activeModal.classList.remove('active');
    this.activeModal = null;
    
    // Restore body scrolling
    document.body.style.overflow = '';
  }

  /**
   * Format a number with commas
   * @param {number} num - Number to format
   * @returns {string} - Formatted number
   */
  formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  /**
   * Format a price with currency symbol
   * @param {number} price - Price to format
   * @param {string} currency - Currency symbol (default: $)
   * @returns {string} - Formatted price
   */
  formatPrice(price, currency = '$') {
    return `${currency}${price.toFixed(2)}`;
  }

  /**
   * Format a percentage change
   * @param {number} change - Percentage change
   * @returns {string} - Formatted percentage with sign
   */
  formatPercentage(change) {
    const sign = change >= 0 ? '+' : '';
    return `${sign}${change.toFixed(2)}%`;
  }

  /**
   * Format a date to a readable string
   * @param {string} dateString - ISO date string
   * @returns {string} - Formatted date
   */
  formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  /**
   * Show a loading spinner in a container
   * @param {HTMLElement} container - Container element
   * @param {string} message - Loading message
   */
  showLoading(container, message = 'Loading...') {
    container.innerHTML = `
      <div class="loading-news">
        <div class="spinner"></div>
        <p>${message}</p>
      </div>
    `;
  }

  /**
   * Show an error message in a container
   * @param {HTMLElement} container - Container element
   * @param {string} message - Error message
   */
  showError(container, message = 'Something went wrong. Please try again.') {
    container.innerHTML = `
      <div class="error-message">
        <i class="fas fa-exclamation-circle"></i>
        <p>${message}</p>
        <button class="retry-btn">Retry</button>
      </div>
    `;
    
    // Add retry button functionality
    const retryBtn = container.querySelector('.retry-btn');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        // Dispatch a custom event that the main app can listen for
        document.dispatchEvent(new CustomEvent('retry-request'));
      });
    }
  }

  /**
   * Show a toast notification
   * @param {string} message - Notification message
   * @param {string} type - Notification type (success, error, info)
   * @param {number} duration - Duration in milliseconds
   */
  showToast(message, type = 'info', duration = 3000) {
    // Create toast container if it doesn't exist
    let toastContainer = document.querySelector('.toast-container');
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.className = 'toast-container';
      document.body.appendChild(toastContainer);
    }
    
    // Create toast element
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-content">
        <i class="fas ${this.getToastIcon(type)}"></i>
        <span>${message}</span>
      </div>
      <button class="toast-close">&times;</button>
    `;
    
    // Add to container
    toastContainer.appendChild(toast);
    
    // Add close button functionality
    const closeBtn = toast.querySelector('.toast-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        this.removeToast(toast);
      });
    }
    
    // Auto remove after duration
    setTimeout(() => {
      this.removeToast(toast);
    }, duration);
    
    // Animate in
    setTimeout(() => {
      toast.classList.add('show');
    }, 10);
  }

  /**
   * Remove a toast notification
   * @param {HTMLElement} toast - Toast element to remove
   */
  removeToast(toast) {
    toast.classList.remove('show');
    toast.classList.add('hide');
    
    // Remove from DOM after animation
    setTimeout(() => {
      toast.remove();
    }, 300);
  }

  /**
   * Get icon class for toast notification
   * @param {string} type - Notification type
   * @returns {string} - Font Awesome icon class
   */
  getToastIcon(type) {
    switch (type) {
      case 'success':
        return 'fa-check-circle';
      case 'error':
        return 'fa-exclamation-circle';
      case 'warning':
        return 'fa-exclamation-triangle';
      case 'info':
      default:
        return 'fa-info-circle';
    }
  }

  /**
   * Save user settings
   */
  saveSettings() {
    // Get settings values
    const themeSelect = document.getElementById('theme-select');
    const refreshInterval = document.getElementById('refresh-interval');
    const newsCount = document.getElementById('news-count');
    const enableNotifications = document.getElementById('enable-notifications');
    const notifyWatchlist = document.getElementById('notify-watchlist');
    const notifyBreaking = document.getElementById('notify-breaking');
    
    // Create settings object
    const settings = {
      theme: themeSelect ? themeSelect.value : this.currentTheme,
      refreshInterval: refreshInterval ? parseInt(refreshInterval.value) : 30,
      newsCount: newsCount ? parseInt(newsCount.value) : 20,
      notifications: {
        enabled: enableNotifications ? enableNotifications.checked : false,
        watchlist: notifyWatchlist ? notifyWatchlist.checked : false,
        breaking: notifyBreaking ? notifyBreaking.checked : false
      },
      view: this.currentView
    };
    
    // Save to local storage
    localStorage.setItem('settings', JSON.stringify(settings));
    
    // Apply theme if changed
    if (settings.theme !== this.currentTheme) {
      this.applyTheme(settings.theme);
      this.currentTheme = settings.theme;
    }
    
    // Close modal
    this.closeModal();
    
    // Show confirmation
    this.showToast('Settings saved successfully', 'success');
    
    // Dispatch event for the app to handle other setting changes
    document.dispatchEvent(new CustomEvent('settings-changed', { detail: settings }));
  }

  /**
   * Reset settings to defaults
   */
  resetSettings() {
    // Default settings
    const defaultSettings = {
      theme: 'light',
      refreshInterval: 30,
      newsCount: 20,
      notifications: {
        enabled: false,
        watchlist: false,
        breaking: false
      },
      view: 'card'
    };
    
    // Update form fields
    const themeSelect = document.getElementById('theme-select');
    if (themeSelect) themeSelect.value = defaultSettings.theme;
    
    const refreshInterval = document.getElementById('refresh-interval');
    if (refreshInterval) refreshInterval.value = defaultSettings.refreshInterval.toString();
    
    const newsCount = document.getElementById('news-count');
    if (newsCount) newsCount.value = defaultSettings.newsCount.toString();
    
    const enableNotifications = document.getElementById('enable-notifications');
    if (enableNotifications) enableNotifications.checked = defaultSettings.notifications.enabled;
    
    const notifyWatchlist = document.getElementById('notify-watchlist');
    if (notifyWatchlist) notifyWatchlist.checked = defaultSettings.notifications.watchlist;
    
    const notifyBreaking = document.getElementById('notify-breaking');
    if (notifyBreaking) notifyBreaking.checked = defaultSettings.notifications.breaking;
    
    // Save to local storage
    localStorage.setItem('settings', JSON.stringify(defaultSettings));
    
    // Apply theme if changed
    if (defaultSettings.theme !== this.currentTheme) {
      this.applyTheme(defaultSettings.theme);
      this.currentTheme = defaultSettings.theme;
    }
    
    // Apply view if changed
    if (defaultSettings.view !== this.currentView) {
      this.setView(defaultSettings.view);
    }
    
    // Show confirmation
    this.showToast('Settings reset to defaults', 'info');
    
    // Dispatch event for the app to handle other setting changes
    document.dispatchEvent(new CustomEvent('settings-changed', { detail: defaultSettings }));
  }

  /**
   * Load settings from local storage
   * @returns {Object} - User settings
   */
  loadSettings() {
    const settingsJson = localStorage.getItem('settings');
    if (!settingsJson) return null;
    
    try {
      return JSON.parse(settingsJson);
    } catch (error) {
      console.error('Error parsing settings:', error);
      return null;
    }
  }

  /**
   * Apply settings to form fields
   * @param {Object} settings - User settings
   */
  applySettingsToForm(settings) {
    if (!settings) return;
    
    const themeSelect = document.getElementById('theme-select');
    if (themeSelect) themeSelect.value = settings.theme || 'light';
    
    const refreshInterval = document.getElementById('refresh-interval');
    if (refreshInterval) refreshInterval.value = (settings.refreshInterval || 30).toString();
    
    const newsCount = document.getElementById('news-count');
    if (newsCount) newsCount.value = (settings.newsCount || 20).toString();
    
    const enableNotifications = document.getElementById('enable-notifications');
    if (enableNotifications && settings.notifications) {
      enableNotifications.checked = settings.notifications.enabled || false;
    }
    
    const notifyWatchlist = document.getElementById('notify-watchlist');
    if (notifyWatchlist && settings.notifications) {
      notifyWatchlist.checked = settings.notifications.watchlist || false;
    }
    
    const notifyBreaking = document.getElementById('notify-breaking');
    if (notifyBreaking && settings.notifications) {
      notifyBreaking.checked = settings.notifications.breaking || false;
    }
  }
}

// Create and export a singleton instance
const uiService = new UiService();