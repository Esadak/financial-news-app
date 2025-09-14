/**
 * Main Application for FinNews Hub
 * Handles data fetching, rendering, and user interactions
 */
class FinNewsApp {
  constructor() {
    // State
    this.newsItems = [];
    this.events = [];
    this.categories = [];
    this.watchlist = [];
    this.currentPage = 1;
    this.itemsPerPage = 20;
    this.refreshInterval = 30; // seconds
    this.refreshTimer = null;
    this.lastUpdated = null;
    this.filters = {
      q: '',
      sinceMinutes: 1440, // 24 hours
      category: '',
      sentiment: ''
    };
    
    // Load watchlist from local storage
    this.loadWatchlist();
    
    // Load settings
    this.loadSettings();
  }

  /**
   * Initialize the application
   */
  async init() {
    // Initialize UI service
    uiService.init();
    
    // Set up event listeners
    this.setupEventListeners();
    
    try {
      // Load categories for filter dropdown
      await this.loadCategories();
      
      // Load initial data
      await Promise.all([
        this.loadNews(),
        this.loadEvents(),
        this.loadMarketIndices()
      ]);
      
      // Start auto-refresh if enabled
      this.startAutoRefresh();
    } catch (error) {
      console.error('Error initializing app:', error);
      uiService.showToast('Failed to initialize application. Please refresh the page.', 'error');
    }
  }

  /**
   * Set up event listeners for user interactions
   */
  setupEventListeners() {
    // Search input
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.addEventListener('input', this.debounce(() => {
        this.filters.q = searchInput.value;
        this.loadNews(true);
      }, 500));
    }
    
    // Filter controls
    const applyFiltersBtn = document.getElementById('apply-filters');
    if (applyFiltersBtn) {
      applyFiltersBtn.addEventListener('click', () => {
        this.applyFilters();
      });
    }
    
    const resetFiltersBtn = document.getElementById('reset-filters');
    if (resetFiltersBtn) {
      resetFiltersBtn.addEventListener('click', () => {
        this.resetFilters();
      });
    }
    
    // Refresh button
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        this.loadNews(true);
      });
    }
    
    // Load more button
    const loadMoreBtn = document.getElementById('load-more');
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', () => {
        this.loadMoreNews();
      });
    }
    
    // Add symbol to watchlist
    const addSymbolBtn = document.getElementById('add-symbol-btn');
    if (addSymbolBtn) {
      addSymbolBtn.addEventListener('click', () => {
        this.addToWatchlist();
      });
    }
    
    const addSymbolInput = document.getElementById('add-symbol');
    if (addSymbolInput) {
      addSymbolInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          this.addToWatchlist();
        }
      });
    }
    
    // Settings changed event
    document.addEventListener('settings-changed', (e) => {
      this.handleSettingsChanged(e.detail);
    });
    
    // Retry request event
    document.addEventListener('retry-request', () => {
      this.loadNews(true);
    });
  }

  /**
   * Load news data from API
   * @param {boolean} refresh - Force refresh
   */
  async loadNews(refresh = false) {
    const newsContainer = document.getElementById('news-container');
    if (!newsContainer) return;
    
    // Show loading state
    uiService.showLoading(newsContainer);
    
    try {
      // Prepare filters
      const filters = {
        ...this.filters,
        limit: this.itemsPerPage,
        refresh: refresh ? 'true' : 'false'
      };
      
      // Fetch news
      const response = await apiService.getNews(filters);
      
      // Update state
      this.newsItems = response.items || [];
      this.lastUpdated = response.lastUpdated;
      
      // Render news
      this.renderNews();
      this.updateLastUpdated();
      
      // Reset current page
      this.currentPage = 1;
    } catch (error) {
      console.error('Error loading news:', error);
      uiService.showError(newsContainer, 'Failed to load news. Please try again.');
    }
  }

  /**
   * Load more news items (pagination)
   */
  async loadMoreNews() {
    const loadMoreBtn = document.getElementById('load-more');
    if (!loadMoreBtn) return;
    
    // Disable button and show loading
    loadMoreBtn.disabled = true;
    loadMoreBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';
    
    try {
      // Increment page
      this.currentPage++;
      
      // Prepare filters
      const filters = {
        ...this.filters,
        limit: this.itemsPerPage * this.currentPage
      };
      
      // Fetch news
      const response = await apiService.getNews(filters);
      
      // Update state
      this.newsItems = response.items || [];
      
      // Render news
      this.renderNews();
      
      // Re-enable button
      loadMoreBtn.disabled = false;
      loadMoreBtn.innerHTML = 'Load More';
      
      // Hide button if no more items
      if (this.newsItems.length < this.itemsPerPage * this.currentPage) {
        loadMoreBtn.style.display = 'none';
      }
    } catch (error) {
      console.error('Error loading more news:', error);
      
      // Re-enable button
      loadMoreBtn.disabled = false;
      loadMoreBtn.innerHTML = 'Load More';
      
      // Show error
      uiService.showToast('Failed to load more news. Please try again.', 'error');
    }
  }

  /**
   * Render news items to the DOM
   */
  renderNews() {
    const newsContainer = document.getElementById('news-container');
    if (!newsContainer) return;
    
    // Clear container
    newsContainer.innerHTML = '';
    
    // Check if we have news
    if (!this.newsItems.length) {
      newsContainer.innerHTML = `
        <div class="no-results">
          <i class="fas fa-search"></i>
          <p>No news found. Try adjusting your filters.</p>
        </div>
      `;
      return;
    }
    
    // Render each news item
    this.newsItems.forEach(item => {
      const newsItem = document.createElement('div');
      newsItem.className = `news-item ${item.sentiment || 'neutral'}`;
      
      newsItem.innerHTML = `
        <div class="news-content">
          <div class="news-source">
            <span class="source-name">${item.source}</span>
            <span class="news-time">${item.timeAgo || ''}</span>
          </div>
          <h3 class="news-title">${item.title}</h3>
          <p class="news-summary">${item.content || 'No content available'}</p>
          <div class="news-footer">
            <span class="news-sentiment sentiment-${item.sentiment || 'neutral'}">
              ${this.getSentimentLabel(item.sentiment)}
            </span>
            <a href="${item.link}" target="_blank" class="news-link">Read More</a>
          </div>
        </div>
      `;
      
      // Add click event to open the article
      newsItem.addEventListener('click', (e) => {
        // Don't trigger if clicking on the "Read More" link
        if (e.target.classList.contains('news-link')) return;
        
        window.open(item.link, '_blank');
      });
      
      newsContainer.appendChild(newsItem);
    });
  }
  /**
   * Get human-readable sentiment label
   * @param {string} sentiment - Sentiment value
   * @returns {string} - Sentiment label
   */
  getSentimentLabel(sentiment) {
    switch (sentiment) {
      case 'positive':
        return '<i class="fas fa-arrow-up"></i> Positive';
      case 'negative':
        return '<i class="fas fa-arrow-down"></i> Negative';
      case 'neutral':
      default:
        return '<i class="fas fa-minus"></i> Neutral';
    }
  }

  /**
   * Update the last updated timestamp
   */
  updateLastUpdated() {
    const lastUpdatedEl = document.getElementById('last-updated');
    if (!lastUpdatedEl || !this.lastUpdated) return;
    
    const date = new Date(this.lastUpdated);
    lastUpdatedEl.textContent = `Last updated: ${date.toLocaleTimeString()}`;
  }

  /**
   * Load economic events
   */
  async loadEvents() {
    const eventsContainer = document.getElementById('events-list');
    if (!eventsContainer) return;
    
    // Show loading state
    eventsContainer.innerHTML = `<div class="loading-events"><p>Loading events...</p></div>`;
    
    try {
      this.events = await apiService.getEvents();
      this.renderEvents();
    } catch (error) {
      console.error('Error loading events:', error);
      eventsContainer.innerHTML = `<div class="error-message"><p>Failed to load economic events.</p></div>`;
    }
  }

  /**
   * Render economic events
   */
  renderEvents() {
    const eventsContainer = document.getElementById('events-list');
    if (!eventsContainer) return;
    
    eventsContainer.innerHTML = '';
    if (!this.events.length) {
      eventsContainer.innerHTML = `<div class="no-events"><p>No upcoming economic events.</p></div>`;
      return;
    }

    const sortedEvents = [...this.events].sort((a, b) => new Date(a.date) - new Date(b.date));

    sortedEvents.forEach(event => {
      const eventItem = document.createElement('div');
      eventItem.className = `event-item ${event.importance || 'medium'}`;
      eventItem.innerHTML = `
        <div class="event-date">${uiService.formatDate(event.date)}</div>
        <div class="event-title">${event.title}</div>
        <div class="event-notes">${event.notes || ''}</div>
      `;
      eventsContainer.appendChild(eventItem);
    });
  }

  /**
   * Load available news categories
   */
  async loadCategories() {
    try {
      this.categories = await apiService.getCategories();
      this.populateCategoryFilter();
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  }

  /**
   * Populate category filter dropdown
   */
  populateCategoryFilter() {
    const categoryFilter = document.getElementById('category-filter');
    if (!categoryFilter) return;
    
    while (categoryFilter.options.length > 1) categoryFilter.remove(1);
    
    this.categories.forEach(category => {
      const option = document.createElement('option');
      option.value = category.toLowerCase();
      option.textContent = category;
      categoryFilter.appendChild(option);
    });
  }

  /**
   * Apply filters
   */
  applyFilters() {
    const timeFilter = document.getElementById('time-filter');
    const categoryFilter = document.getElementById('category-filter');
    const sentimentFilter = document.getElementById('sentiment-filter');

    if (timeFilter) this.filters.sinceMinutes = parseInt(timeFilter.value);
    if (categoryFilter) this.filters.category = categoryFilter.value;
    if (sentimentFilter) this.filters.sentiment = sentimentFilter.value;

    const filterContent = document.getElementById('filter-content');
    if (filterContent) filterContent.classList.remove('active');

    this.loadNews(true);
  }

  /**
   * Reset filters
   */
  resetFilters() {
    const timeFilter = document.getElementById('time-filter');
    if (timeFilter) timeFilter.value = '1440';
    
    const categoryFilter = document.getElementById('category-filter');
    if (categoryFilter) categoryFilter.value = '';
    
    const sentimentFilter = document.getElementById('sentiment-filter');
    if (sentimentFilter) sentimentFilter.value = '';
    
    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.value = '';
    
    this.filters = { q: '', sinceMinutes: 1440, category: '', sentiment: '' };

    const filterContent = document.getElementById('filter-content');
    if (filterContent) filterContent.classList.remove('active');

    this.loadNews(true);
  }

  /**
   * Load market indices (mock demo)
   */
  async loadMarketIndices() {
    try {
      const indices = {
        sp500: { value: 5284.32, change: 0.75 },
        nasdaq: { value: 16832.15, change: 1.25 },
        djia: { value: 38912.78, change: -0.32 }
      };

      this.updateMarketIndex('sp500', indices.sp500);
      this.updateMarketIndex('nasdaq', indices.nasdaq);
      this.updateMarketIndex('djia', indices.djia);
    } catch (error) {
      console.error('Error loading market indices:', error);
    }
  }

  /**
   * Update market index in DOM
   */
  updateMarketIndex(id, data) {
    const indexEl = document.getElementById(id);
    if (!indexEl) return;

    const valueEl = indexEl.querySelector('.index-value');
    if (valueEl) valueEl.textContent = uiService.formatNumber(data.value);

    const changeEl = indexEl.querySelector('.index-change');
    if (changeEl) {
      const changeText = data.change >= 0 ? `+${data.change}%` : `${data.change}%`;
      changeEl.textContent = changeText;
      changeEl.className = `index-change ${data.change >= 0 ? 'positive' : 'negative'}`;
    }
  }

  /**
   * Watchlist management: add, remove, render
   */
  async addToWatchlist() {
    const input = document.getElementById('add-symbol');
    if (!input) return;

    const symbol = input.value.trim().toUpperCase();
    if (!symbol) return;

    if (this.watchlist.some(item => item.symbol === symbol)) {
      uiService.showToast(`${symbol} is already in your watchlist`, 'info');
      input.value = '';
      return;
    }

    try {
      const stockData = await apiService.getStockData(symbol);
      if (!stockData) {
        uiService.showToast(`Could not find data for ${symbol}`, 'error');
        return;
      }

      this.watchlist.push({ symbol, price: stockData.price, change: stockData.percentChange });
      this.saveWatchlist();
      this.renderWatchlist();
      input.value = '';
      uiService.showToast(`Added ${symbol} to watchlist`, 'success');
    } catch (error) {
      console.error(`Error adding ${symbol} to watchlist:`, error);
      uiService.showToast(`Failed to add ${symbol} to watchlist`, 'error');
    }
  }

  removeFromWatchlist(symbol) {
    this.watchlist = this.watchlist.filter(item => item.symbol !== symbol);
    this.saveWatchlist();
    this.renderWatchlist();
    uiService.showToast(`Removed ${symbol} from watchlist`, 'info');
  }

  renderWatchlist() {
    const watchlistContainer = document.getElementById('watchlist-items');
    if (!watchlistContainer) return;

    watchlistContainer.innerHTML = '';
    if (!this.watchlist.length) {
      watchlistContainer.innerHTML = `<div class="empty-watchlist"><p>Add stocks to your watchlist</p></div>`;
      return;
    }

    this.watchlist.forEach(item => {
      const watchlistItem = document.createElement('div');
      watchlistItem.className = 'watchlist-item';
      watchlistItem.dataset.symbol = item.symbol;

      watchlistItem.innerHTML = `
        <span class="watchlist-symbol">${item.symbol}</span>
        <div class="watchlist-price">
          <span>${uiService.formatPrice(item.price)}</span>
          <span class="watchlist-change ${item.change >= 0 ? 'positive' : 'negative'}">
            ${uiService.formatPercentage(item.change)}
          </span>
        </div>
      `;

      watchlistItem.addEventListener('click', () => this.showStockDetails(item.symbol));
      watchlistItem.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (confirm(`Remove ${item.symbol} from watchlist?`)) this.removeFromWatchlist(item.symbol);
      });

      watchlistContainer.appendChild(watchlistItem);
    });
  }

  /**
   * Show stock details modal
   */
  async showStockDetails(symbol) {
    const modal = document.getElementById('stock-modal');
    const modalTitle = document.getElementById('modal-stock-title');
    const modalPrice = document.getElementById('modal-stock-price');
    const modalChange = document.getElementById('modal-stock-change');
    const modalOpen = document.getElementById('modal-stock-open');
    const modalHigh = document.getElementById('modal-stock-high');
    const modalLow = document.getElementById('modal-stock-low');
    const modalPrev = document.getElementById('modal-stock-prev');
    const modalNews = document.getElementById('modal-stock-news');

    if (!modal || !modalTitle) return;
    modalTitle.textContent = symbol;

    if (modalPrice) modalPrice.textContent = '--';
    if (modalChange) modalChange.textContent = '--';
    if (modalOpen) modalOpen.textContent = '--';
    if (modalHigh) modalHigh.textContent = '--';
    if (modalLow) modalLow.textContent = '--';
    if (modalPrev) modalPrev.textContent = '--';
    if (modalNews) modalNews.innerHTML = '<p>Loading news...</p>';

    uiService.openModal('stock-modal');

    try {
      const stockData = await apiService.getStockData(symbol);
      if (modalPrice) modalPrice.textContent = uiService.formatPrice(stockData.price);
      if (modalChange) {
        const changeText = `${stockData.percentChange >= 0 ? '+' : ''}${stockData.percentChange.toFixed(2)}% (${stockData.change >= 0 ? '+' : ''}${stockData.change.toFixed(2)})`;
        modalChange.textContent = changeText;
        modalChange.className = stockData.percentChange >= 0 ? 'positive' : 'negative';
      }
      if (modalOpen) modalOpen.textContent = uiService.formatPrice(stockData.open);
      if (modalHigh) modalHigh.textContent = uiService.formatPrice(stockData.high);
      if (modalLow) modalLow.textContent = uiService.formatPrice(stockData.low);
      if (modalPrev) modalPrev.textContent = uiService.formatPrice(stockData.previousClose);

      this.createStockChart(symbol, stockData);
      this.loadStockNews(symbol);
    } catch (error) {
      console.error(`Error loading details for ${symbol}:`, error);
      if (modalNews) modalNews.innerHTML = `<div class="error-message"><p>Failed to load stock data. Please try again.</p></div>`;
    }
  }

  /**
   * Create stock price chart
   */
  createStockChart(symbol, data) {
    const chartCanvas = document.getElementById('stock-chart');
    if (!chartCanvas) return;

    if (this.stockChart) this.stockChart.destroy();

    const today = new Date();
    const labels = [];
    const prices = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(today.getDate() - i);
      labels.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
      const randomFactor = 0.98 + Math.random() * 0.04;
      prices.push((data.price * randomFactor).toFixed(2));
    }

    this.stockChart = new Chart(chartCanvas, {
      type: 'line',
      data: { labels, datasets: [{ label: symbol, data: prices, borderColor: data.change >= 0 ? '#198754' : '#dc3545', backgroundColor: data.change >= 0 ? 'rgba(25, 135, 84, 0.1)' : 'rgba(220, 53, 69, 0.1)', borderWidth: 2, tension: 0.1, fill: true }] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: 'rgba(0, 0, 0, 0.05)' }, ticks: { callback: function(value) { return '$' + value; } } }
        }
      }
    });
  }

  /**
   * Load news for a specific stock
   */
  async loadStockNews(symbol) {
    const modalNews = document.getElementById('modal-stock-news');
    if (!modalNews) return;

    try {
      const news = await apiService.getStockNews(symbol);
      if (!news.length) {
        modalNews.innerHTML = `<p>No recent news found for ${symbol}.</p>`;
        return;
      }

      modalNews.innerHTML = '';
      news.forEach(item => {
        const newsItem = document.createElement('div');
        newsItem.className = 'modal-news-item';
        newsItem.innerHTML = `<div class="modal-news-time">${item.timeAgo || ''}</div><div class="modal-news-title">${item.title}</div>`;
        newsItem.addEventListener('click', () => window.open(item.link, '_blank'));
        modalNews.appendChild(newsItem);
      });
    } catch (error) {
      console.error(`Error loading news for ${symbol}:`, error);
      modalNews.innerHTML = `<p>Failed to load news for ${symbol}.</p>`;
    }
  }

  /**
   * Watchlist persistence
   */
  saveWatchlist() {
    localStorage.setItem('watchlist', JSON.stringify(this.watchlist));
  }

  loadWatchlist() {
    const watchlistJson = localStorage.getItem('watchlist');
    if (!watchlistJson) { this.watchlist = []; return; }
    try { this.watchlist = JSON.parse(watchlistJson); } catch (error) { this.watchlist = []; console.error('Error parsing watchlist:', error); }
  }

  /**
   * Auto-refresh timer
   */
  startAutoRefresh() {
    if (this.refreshTimer) clearInterval(this.refreshTimer);
    if (this.refreshInterval <= 0) return;
    this.refreshTimer = setInterval(() => this.loadNews(), this.refreshInterval * 1000);
  }

  /**
   * Load and apply settings
   */
  loadSettings() {
    const settings = uiService.loadSettings();
    if (!settings) return;
    if (settings.refreshInterval !== undefined) this.refreshInterval = settings.refreshInterval;
    if (settings.newsCount !== undefined) this.itemsPerPage = settings.newsCount;
    uiService.applySettingsToForm(settings);
  }

  handleSettingsChanged(settings) {
    if (settings.refreshInterval !== this.refreshInterval) { this.refreshInterval = settings.refreshInterval; this.startAutoRefresh(); }
    if (settings.newsCount !== this.itemsPerPage) { this.itemsPerPage = settings.newsCount; this.loadNews(true); }
  }

  debounce(func, wait) {
    let timeout;
    return function(...args) { clearTimeout(timeout); timeout = setTimeout(() => func.apply(this, args), wait); };
  }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  const app = new FinNewsApp();
  app.init();
});
