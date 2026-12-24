# CineVerse – Movie Search App

## About the Project
CineVerse is a movie and TV show search application developed using HTML, CSS, and JavaScript. It uses The Movie Database (TMDB) API to display movie information, ratings, posters, and details.

## Features
- Search movies and TV shows.
- Filter by year, language, type, and rating.
- Browse trending, top-rated, now-playing, and upcoming movies.
- View movie details and cast information.
- Explore trailers.
- Add and manage a personal watchlist.
- Organize watchlist into Plan to Watch, Watching, and Watched.
- Add personal ratings and notes.
- View watch statistics.
- Responsive user interface.

## Technologies Used
- HTML5
- CSS3
- JavaScript
- TMDB API

## Project Structure
- `index.html` – Application structure.
- `style.css` – Application styling.
- `script.js` – Application functionality.
- `config.example.js` – Example API configuration.
- `config.local.js` – Local API configuration (not uploaded).
- `assets/` – Images and other assets.

## API Configuration

This project uses the TMDB API.

1. Create a TMDB account.
2. Request your own API key from TMDB.
3. Open `config.example.js`.
4. Create a local file named `config.local.js`.
5. Add your own TMDB API key using the same configuration format:

```javascript
window.TMDB_CONFIG = {
    API_KEY: "YOUR_TMDB_API_KEY"
};
```

6. Save the file and run the application.

**Security Note:** Never upload `config.local.js` or expose your actual API credentials in a public repository.

The API key is used in a client-side JavaScript application. Therefore, it may be visible in browser developer tools and network requests. Use the key according to TMDB's terms and applicable usage restrictions.

## Run the Project
1. Clone or download the repository.
2. Configure your local TMDB API key.
3. Open the project folder in Visual Studio Code.
4. Run `index.html` using Live Server.

## API Credits
Movie and TV data provided by [The Movie Database (TMDB)](https://www.themoviedb.org/).

This product uses the TMDB API but is not endorsed or certified by TMDB.

## Author
Developed as an educational project.
