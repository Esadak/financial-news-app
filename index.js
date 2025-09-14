const express = require('express');
const RSSParser = require('rss-parser');
const fetch = require('node-fetch');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const parser = new RSSParser({timeout: 10000});

// Expanded list of RSS feeds
const RSS_FEEDS = [
  {name: 'Reuters Markets', url: 'https://feeds.reuters.com/reuters/marketsNews'},
  {name: 'CNBC', url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html'},
  {name: 'Google News - Markets', url: 'https://news.google.com/rss/search?q=market OR stock OR central+bank OR inflation&hl=en-US&gl=US&ceid=US:en'},
  {name: 'Google News - Stocks', url: 'https://news.google.com/rss/search?q=stocks OR stocks+news&hl=en-US&gl=US&ceid=US:en'},
  {name: 'Yahoo Finance', url: 'https://finance.yahoo.com/news/rssindex'},
  {name: 'MarketWatch', url: 'http://feeds.marketwatch.com/marketwatch/topstories/'},
  {name: 'Bloomberg', url: 'https://www.bloomberg.com/feed/podcast/etf-report'}
];

// Cache for news items
let newsCache = {
  items: [],
  lastUpdated: null,
  ttl: 5 * 60 * 1000 // 5 minutes cache TTL
};

// Cache for stock data
const stockCache = new Map();
const STOCK_CACHE_TTL = 15 * 60 * 1000; // 15 minutes

async function fetchRssItems() {
  const items = [];
  for (const feed of RSS_FEEDS) {
    try {
      const parsed = await parser.parseURL(feed.url);
      const sourceName = (parsed && parsed.title) ? parsed.title : feed.name;
      if (parsed && parsed.items) {
        parsed.items.forEach(item => {
          items.push({
            title: item.title || '',
            link: item.link || item.guid || '',
            pubDate: item.isoDate || item.pubDate || null,
            content: item.contentSnippet || item.content || item.summary || '',
            source: sourceName,
            categories: item.categories || []
          });
        });
      }
    } catch (err) {
      console.error('RSS fetch error for', feed.url, err && err.message);
    }
  }
  return items;
}

async function fetchFinnhubItems() {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch(`https://finnhub.io/api/v1/news?category=general&token=${key}`);
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.map(n => ({
      title: n.headline || '',
      link: n.url || '',
      pubDate: n.datetime ? (new Date(n.datetime * 1000)).toISOString() : null,
      content: n.summary || '',
      source: 'Finnhub',
      categories: n.category ? [n.category] : [],
      related: n.related || '',
      sentiment: n.sentiment
    }));
  } catch (err) {
    console.error('Finnhub error', err && err.message);
    return [];
  }
}

// New function to analyze sentiment of news articles
function analyzeSentiment(text) {
  // Simple sentiment analysis based on keywords
  // In a real app, you might use a more sophisticated NLP library or API
  const positiveWords = ['gain', 'rise', 'up', 'growth', 'profit', 'positive', 'bull', 'rally', 'surge'];
  const negativeWords = ['loss', 'fall', 'down', 'decline', 'negative', 'bear', 'crash', 'drop', 'plunge'];
  
  const lowerText = text.toLowerCase();
  let score = 0;
  
  positiveWords.forEach(word => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    const matches = (lowerText.match(regex) || []).length;
    score += matches;
  });
  
  negativeWords.forEach(word => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    const matches = (lowerText.match(regex) || []).length;
    score -= matches;
  });
  
  if (score > 2) return 'positive';
  if (score < -2) return 'negative';
  return 'neutral';
}

function dedupeAndNormalize(items) {
  const seen = new Map();
  const out = [];
  for (const it of items) {
    const key = ((it.title || '') + '||' + (it.link || '')).trim();
    if (seen.has(key)) continue;
    seen.set(key, true);
    // normalize pubDate to ISO if possible
    let date = null;
    if (it.pubDate) {
      try {
        date = new Date(it.pubDate);
        if (!isNaN(date)) date = date.toISOString();
        else date = null;
      } catch (e) { date = null; }
    }
    
    // Add sentiment analysis
    const sentiment = it.sentiment || analyzeSentiment(it.title + ' ' + (it.content || ''));
    
    out.push({
      title: it.title || '',
      link: it.link || '',
      pubDate: date,
      content: it.content || '',
      source: it.source || '',
      categories: it.categories || [],
      sentiment: sentiment,
      related: it.related || ''
    });
  }
  return out;
}

function timeAgoISO(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return sec + 's';
  const min = Math.floor(sec / 60);
  if (min < 60) return min + 'm';
  const h = Math.floor(min / 60);
  if (h < 24) return h + 'h';
  const d = Math.floor(h / 24);
  return d + 'd';
}

// Function to extract stock symbols from news
function extractStockSymbols(item) {
  const text = item.title + ' ' + item.content;
  const symbolRegex = /\$([A-Z]{1,5})\b/g;
  const matches = text.match(symbolRegex);
  if (!matches) return [];
  
  return [...new Set(matches.map(m => m.substring(1)))];
}

// Function to fetch stock price data
async function fetchStockPrice(symbol) {
  // Check cache first
  const now = Date.now();
  if (stockCache.has(symbol)) {
    const cached = stockCache.get(symbol);
    if (now - cached.timestamp < STOCK_CACHE_TTL) {
      return cached.data;
    }
  }
  
  const key = process.env.FINNHUB_API_KEY;
  if (!key) return null;
  
  try {
    const res = await fetch(`https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${key}`);
    const data = await res.json();
    
    if (data && data.c) {
      const stockData = {
        price: data.c,
        change: data.d,
        percentChange: data.dp,
        high: data.h,
        low: data.l,
        open: data.o,
        previousClose: data.pc
      };
      
      // Update cache
      stockCache.set(symbol, {
        timestamp: now,
        data: stockData
      });
      
      return stockData;
    }
    return null;
  } catch (err) {
    console.error(`Error fetching stock data for ${symbol}:`, err.message);
    return null;
  }
}

// Enhanced news endpoint with caching
app.get('/api/news', async (req, res) => {
  try {
    const q = (req.query.q || '').toLowerCase();
    const limit = parseInt(req.query.limit) || 100;
    const sinceMinutes = parseInt(req.query.sinceMinutes || '1440'); // default 24h
    const category = (req.query.category || '').toLowerCase();
    const sentiment = (req.query.sentiment || '').toLowerCase();
    const forceRefresh = req.query.refresh === 'true';
    
    // Check if we can use cached data
    const now = Date.now();
    if (!forceRefresh && newsCache.lastUpdated && (now - newsCache.lastUpdated < newsCache.ttl)) {
      console.log('Using cached news data');
      let items = [...newsCache.items];
      
      // Apply filters to cached data
      if (q) {
        items = items.filter(it => (it.title + ' ' + it.content + ' ' + it.source).toLowerCase().includes(q));
      }
      
      if (category) {
        items = items.filter(it => {
          if (!it.categories || !it.categories.length) return false;
          return it.categories.some(cat => cat.toLowerCase().includes(category));
        });
      }
      
      if (sentiment && ['positive', 'negative', 'neutral'].includes(sentiment)) {
        items = items.filter(it => it.sentiment === sentiment);
      }
      
      // Filter by time
      if (sinceMinutes > 0) {
        const cutoff = now - (sinceMinutes * 60 * 1000);
        items = items.filter(it => {
          if (!it.pubDate) return false;
          const t = new Date(it.pubDate).getTime();
          return !isNaN(t) && t >= cutoff;
        });
      }
      
      // Sort by date
      items = items.sort((a, b) => {
        const ta = a.pubDate ? new Date(a.pubDate).getTime() : 0;
        const tb = b.pubDate ? new Date(b.pubDate).getTime() : 0;
        return tb - ta;
      });
      
      return res.json({
        items: items.slice(0, limit),
        cached: true,
        lastUpdated: newsCache.lastUpdated
      });
    }
    
    // If we get here, we need to fetch fresh data
    const [rssItems, finnhubItems] = await Promise.all([fetchRssItems(), fetchFinnhubItems()]);
    let items = rssItems.concat(finnhubItems);
    items = dedupeAndNormalize(items);
    
    // Update cache
    newsCache = {
      items: items,
      lastUpdated: now,
      ttl: newsCache.ttl
    };
    
    // Apply filters
    if (q) {
      items = items.filter(it => (it.title + ' ' + it.content + ' ' + it.source).toLowerCase().includes(q));
    }
    
    if (category) {
      items = items.filter(it => {
        if (!it.categories || !it.categories.length) return false;
        return it.categories.some(cat => cat.toLowerCase().includes(category));
      });
    }
    
    if (sentiment && ['positive', 'negative', 'neutral'].includes(sentiment)) {
      items = items.filter(it => it.sentiment === sentiment);
    }
    
    // Filter by time
    if (sinceMinutes > 0) {
      const cutoff = now - (sinceMinutes * 60 * 1000);
      items = items.filter(it => {
        if (!it.pubDate) return false;
        const t = new Date(it.pubDate).getTime();
        return !isNaN(t) && t >= cutoff;
      });
    }
    
    // Compute timeAgo and sort by date desc
    items = items.map(it => {
      return {...it, timeAgo: timeAgoISO(it.pubDate)};
    }).sort((a, b) => {
      const ta = a.pubDate ? new Date(a.pubDate).getTime() : 0;
      const tb = b.pubDate ? new Date(b.pubDate).getTime() : 0;
      return tb - ta;
    });
    
    res.json({
      items: items.slice(0, limit),
      cached: false,
      lastUpdated: now
    });
  } catch (err) {
    console.error('Error in /api/news', err && err.message);
    res.status(500).json({error: 'internal', message: err.message});
  }
});

// Enhanced economic events API
app.get('/api/events', (req, res) => {
  const events = [
    {id: 1, title: 'ECB Rate Decision', date: '2025-09-25', notes: 'Expected announcement from ECB', importance: 'high'},
    {id: 2, title: 'US Jobs Report (NFP)', date: '2025-10-03', notes: 'Monthly employment data', importance: 'high'},
    {id: 3, title: 'Federal Reserve FOMC Meeting', date: '2025-11-01', notes: 'Rate decision and statement', importance: 'high'},
    {id: 4, title: 'US CPI Data', date: '2025-09-18', notes: 'Consumer Price Index - inflation data', importance: 'medium'},
    {id: 5, title: 'US GDP Q3 (Preliminary)', date: '2025-10-29', notes: 'First estimate of Q3 GDP', importance: 'medium'},
    {id: 6, title: 'Bank of England Meeting', date: '2025-10-05', notes: 'Rate decision and minutes', importance: 'medium'},
    {id: 7, title: 'US Retail Sales', date: '2025-09-17', notes: 'Monthly retail sales data', importance: 'low'}
  ];
  
  // Filter by importance if requested
  const importance = (req.query.importance || '').toLowerCase();
  if (importance && ['high', 'medium', 'low'].includes(importance)) {
    return res.json(events.filter(e => e.importance === importance));
  }
  
  res.json(events);
});

// New endpoint to get stock data
app.get('/api/stock/:symbol', async (req, res) => {
  try {
    const symbol = req.params.symbol.toUpperCase();
    const data = await fetchStockPrice(symbol);
    
    if (!data) {
      return res.status(404).json({ error: 'Stock data not found' });
    }
    
    res.json(data);
  } catch (err) {
    console.error('Error fetching stock data:', err.message);
    res.status(500).json({ error: 'internal', message: err.message });
  }
});

// New endpoint to get news related to a specific stock
app.get('/api/stock/:symbol/news', async (req, res) => {
  try {
    const symbol = req.params.symbol.toUpperCase();
    const limit = parseInt(req.query.limit) || 10;
    
    // First check if we need to refresh the cache
    const now = Date.now();
    if (!newsCache.lastUpdated || (now - newsCache.lastUpdated > newsCache.ttl)) {
      const [rssItems, finnhubItems] = await Promise.all([fetchRssItems(), fetchFinnhubItems()]);
      let items = rssItems.concat(finnhubItems);
      newsCache = {
        items: dedupeAndNormalize(items),
        lastUpdated: now,
        ttl: newsCache.ttl
      };
    }
    
    // Filter news for the specific symbol
    const symbolNews = newsCache.items.filter(item => {
      // Check if symbol is mentioned in title or content
      const text = (item.title + ' ' + item.content).toLowerCase();
      return text.includes(symbol.toLowerCase()) || 
             (item.related && item.related.toLowerCase().includes(symbol.toLowerCase()));
    });
    
    // Add timeAgo and sort
    const results = symbolNews.map(it => {
      return {...it, timeAgo: timeAgoISO(it.pubDate)};
    }).sort((a, b) => {
      const ta = a.pubDate ? new Date(a.pubDate).getTime() : 0;
      const tb = b.pubDate ? new Date(b.pubDate).getTime() : 0;
      return tb - ta;
    });
    
    res.json(results.slice(0, limit));
  } catch (err) {
    console.error(`Error fetching news for ${req.params.symbol}:`, err.message);
    res.status(500).json({ error: 'internal', message: err.message });
  }
});

// User preferences API (simple in-memory storage for demo)
const userPreferences = new Map();

app.post('/api/preferences', (req, res) => {
  const { userId, preferences } = req.body;
  
  if (!userId || !preferences) {
    return res.status(400).json({ error: 'Missing userId or preferences' });
  }
  
  userPreferences.set(userId, preferences);
  res.json({ success: true });
});

app.get('/api/preferences/:userId', (req, res) => {
  const userId = req.params.userId;
  
  if (!userPreferences.has(userId)) {
    return res.status(404).json({ error: 'User preferences not found' });
  }
  
  res.json(userPreferences.get(userId));
});

// Categories endpoint
app.get('/api/categories', (req, res) => {
  const categories = [
    'Markets',
    'Stocks',
    'Bonds',
    'Commodities',
    'Currencies',
    'Crypto',
    'Economy',
    'Politics',
    'Technology',
    'Healthcare',
    'Energy'
  ];
  
  res.json(categories);
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: Date.now()
  });
});

// Serve frontend static files
app.use(express.static(path.join(__dirname, 'public')));

// Fallback to index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});