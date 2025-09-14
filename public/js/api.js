/**
 * API Service for FinNews Hub
 * Handles all API calls to the backend
 */
class ApiService {
  constructor() {
    this.baseUrl = window.location.origin;
    this.endpoints = {
      news: '/api/news',
      events: '/api/events',
      stock: '/api/stock',
      categories: '/api/categories',
      preferences: '/api/preferences'
    };
  }

  /**
   * Fetch news with optional filters
   * @param {Object} filters - Query parameters
   * @returns {Promise<Array>} - News items
   */
  async getNews(filters = {}) {
    try {
      const queryParams = new URLSearchParams();
      
      // Add filters to query params
      if (filters.q) queryParams.append('q', filters.q);
      if (filters.limit) queryParams.append('limit', filters.limit);
      if (filters.sinceMinutes) queryParams.append('sinceMinutes', filters.sinceMinutes);
      if (filters.category) queryParams.append('category', filters.category);
      if (filters.sentiment) queryParams.append('sentiment', filters.sentiment);
      if (filters.refresh) queryParams.append('refresh', filters.refresh);
      
      const url = `${this.endpoints.news}?${queryParams.toString()}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch news: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error fetching news:', error);
      throw error;
    }
  }

  /**
   * Fetch economic events
   * @param {string} importance - Filter by importance (optional)
   * @returns {Promise<Array>} - Economic events
   */
  async getEvents(importance = '') {
    try {
      const url = importance 
        ? `${this.endpoints.events}?importance=${importance}`
        : this.endpoints.events;
      
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch events: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error fetching events:', error);
      throw error;
    }
  }

  /**
   * Fetch stock data for a symbol
   * @param {string} symbol - Stock symbol
   * @returns {Promise<Object>} - Stock data
   */
  async getStockData(symbol) {
    try {
      const response = await fetch(`${this.endpoints.stock}/${symbol}`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch stock data: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error(`Error fetching stock data for ${symbol}:`, error);
      throw error;
    }
  }

  /**
   * Fetch news related to a specific stock
   * @param {string} symbol - Stock symbol
   * @param {number} limit - Number of news items to fetch
   * @returns {Promise<Array>} - Stock-related news
   */
  async getStockNews(symbol, limit = 5) {
    try {
      const response = await fetch(`${this.endpoints.stock}/${symbol}/news?limit=${limit}`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch stock news: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error(`Error fetching news for ${symbol}:`, error);
      throw error;
    }
  }

  /**
   * Fetch available news categories
   * @returns {Promise<Array>} - Categories
   */
  async getCategories() {
    try {
      const response = await fetch(this.endpoints.categories);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch categories: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error fetching categories:', error);
      throw error;
    }
  }

  /**
   * Save user preferences
   * @param {string} userId - User ID
   * @param {Object} preferences - User preferences
   * @returns {Promise<Object>} - Response
   */
  async savePreferences(userId, preferences) {
    try {
      const response = await fetch(this.endpoints.preferences, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ userId, preferences })
      });
      
      if (!response.ok) {
        throw new Error(`Failed to save preferences: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error saving preferences:', error);
      throw error;
    }
  }

  /**
   * Get user preferences
   * @param {string} userId - User ID
   * @returns {Promise<Object>} - User preferences
   */
  async getPreferences(userId) {
    try {
      const response = await fetch(`${this.endpoints.preferences}/${userId}`);
      
      if (response.status === 404) {
        return null; // No preferences found
      }
      
      if (!response.ok) {
        throw new Error(`Failed to fetch preferences: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error fetching preferences:', error);
      throw error;
    }
  }

  /**
   * Check API health
   * @returns {Promise<Object>} - Health status
   */
  async checkHealth() {
    try {
      const response = await fetch('/api/health');
      
      if (!response.ok) {
        throw new Error(`Health check failed: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Health check error:', error);
      throw error;
    }
  }
}

// Create and export a singleton instance
const apiService = new ApiService();