# FinNews Hub - Enhanced Financial News Aggregator

FinNews Hub is a comprehensive financial news aggregator that brings together the latest market news from various sources, provides stock tracking capabilities, and offers a modern, responsive user interface.

## Features

- **Real-time News Aggregation**: Collects and displays financial news from multiple RSS feeds and APIs
- **Sentiment Analysis**: Automatically analyzes news sentiment to identify positive, negative, or neutral articles
- **Stock Tracking**: Monitor your favorite stocks with a customizable watchlist
- **Stock Details**: View detailed stock information including price, change, and related news
- **Economic Calendar**: Stay informed about upcoming economic events
- **Modern UI**: Responsive design with light/dark mode support
- **Customizable Filters**: Filter news by time range, category, and sentiment
- **User Preferences**: Save your settings and preferences for a personalized experience

## Contents

- `index.js` — Express server that exposes various APIs and serves the frontend
- `public/` — Modern single-page frontend (HTML/CSS/JS)
- `.env` — Environment variables configuration
- `package.json` — Node dependencies & scripts

## Prerequisites

- Node.js (v16 or later recommended)
- npm (comes with Node.js)

## Installation & Running

1. Clone the repository or unzip the project files
2. Open a terminal in the project directory
3. Configure your environment variables:
   ```bash
   # Edit .env file with your API keys (optional)
   # FINNHUB_API_KEY is optional but recommended for additional news sources
   ```
4. Install dependencies:
   ```bash
   npm install
   ```
5. Start the server:
   ```bash
   npm start
   ```
   The server starts by default on `http://localhost:5000`

6. For development with auto-restart:
   ```bash
   npm run dev
   ```

7. Open your browser and navigate to:
   ```
   http://localhost:5000
   ```

## API Endpoints

- `/api/news` - Get financial news with optional filters
  - Query parameters:
    - `q`: Search query
    - `limit`: Maximum number of items to return
    - `sinceMinutes`: Only return news from the last X minutes
    - `category`: Filter by category
    - `sentiment`: Filter by sentiment (positive, negative, neutral)
    - `refresh`: Force refresh the cache

- `/api/events` - Get economic calendar events
  - Query parameters:
    - `importance`: Filter by importance (high, medium, low)

- `/api/stock/:symbol` - Get stock data for a specific symbol

- `/api/stock/:symbol/news` - Get news related to a specific stock
  - Query parameters:
    - `limit`: Maximum number of items to return

- `/api/categories` - Get available news categories

- `/api/preferences` - Save user preferences (POST)
  - Body: `{ userId, preferences }`

- `/api/preferences/:userId` - Get user preferences

- `/api/health` - Check API health status

## Customization Options

### Adding More News Sources

To add more RSS feeds, edit the `RSS_FEEDS` array in `index.js`:

```javascript
const RSS_FEEDS = [
  // Existing feeds...
  {name: 'Your Source Name', url: 'https://your-rss-feed-url'},
];
```

### Integrating Additional APIs

The application is designed to be easily extended with additional data sources. You can add more API integrations in `index.js` by creating new endpoints and services.

## User Interface Features

- **Theme Toggle**: Switch between light and dark mode
- **View Options**: Choose between card or list view for news
- **Watchlist**: Add and track your favorite stocks
- **Filters**: Filter news by time range, category, and sentiment
- **Search**: Search for specific news topics
- **Settings**: Customize refresh interval, news count, and notification preferences

## Browser Support

The application is compatible with all modern browsers:
- Chrome
- Firefox
- Safari
- Edge

## License

MIT