

// ========================================
// 1. API CONFIGURATION
// ========================================

const API_BASE = "https://api.themoviedb.org/3";
const IMAGE_BASE = "https://image.tmdb.org/t/p/w342";


// ========================================
// 2. HTML ELEMENTS
// ========================================

const trendingMovies = document.getElementById("trendingMovies");
const topRatedMovies = document.getElementById("topRatedMovies");
const nowPlayingMovies = document.getElementById("nowPlayingMovies");
const upcomingMovies = document.getElementById("upcomingMovies");

const loading = document.getElementById("loading");
const errorMessage = document.getElementById("errorMessage");

const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const yearFilter = document.getElementById("yearFilter");
const typeFilter = document.getElementById("typeFilter");
const ratingFilter = document.getElementById("ratingFilter");
const languageFilter = document.getElementById("languageFilter");

const searchResults = document.getElementById("searchResults");
const loadMoreBtn = document.getElementById("loadMoreBtn");

const movieDialog = document.getElementById("movieDialog");
const movieDetails = document.getElementById("movieDetails");
const closeDialog = document.getElementById("closeDialog");

// Hide the original Close button until movie details are loaded.
// It will be moved below Add to Watchlist.
closeDialog.hidden = true;
// Close popup when clicking outside
movieDialog.addEventListener("click", function(event) {
    if (event.target === movieDialog) {
        movieDialog.close();
    }
});

const watchlistItems = document.getElementById("watchlistItems");
const watchedCount = document.getElementById("watchedCount");
const planCount = document.getElementById("planCount");
const watchingCount = document.getElementById("watchingCount");
const averageRating = document.getElementById("averageRating");
const totalWatchTime = document.getElementById("totalWatchTime");
const watchlistRatingFilter = document.getElementById("watchlistRatingFilter");
const watchlistSort = document.getElementById("watchlistSort");


// ========================================
// 3. SEARCH VARIABLES
// ========================================

let currentSearchPage = 1;
let totalSearchPages = 1;

let searchTimer = null;
let searchRequestId = 0;
let searchController = null;

let watchlist = loadWatchlist();
let activeWatchlistStatus = "plan";


// ========================================
// 4. CHECK API CONFIGURATION
// ========================================

if (!window.TMDB_CONFIG || !window.TMDB_CONFIG.API_KEY) {
    showError("API key missing. Check config.local.js");
} else {
    initializeApp();
}


// ========================================
// 5. ERROR MESSAGE
// ========================================

function showError(message) {
    errorMessage.textContent = message;
}


// ========================================
// 6. TMDB API FUNCTION
// ========================================

async function tmdb(path, params = {}, options = {}) {

    const url = new URL(API_BASE + path);

    url.searchParams.set("api_key", window.TMDB_CONFIG.API_KEY);
    url.searchParams.set("language", "en-US");

    Object.entries(params).forEach(([key, value]) => {
        if (value !== null && value !== "") {
            url.searchParams.set(key, value);
        }
    });

   const response = await fetch(url, options);

    if (response.status === 401) {
        throw new Error("Invalid API key. Check your TMDB configuration.");
    }

    if (response.status === 429) {
        throw new Error("Too many requests. Please wait.");
    }

    if (!response.ok) {
        throw new Error("TMDB Error: " + response.status);
    }

    return response.json();
}


// ========================================
// 7. NORMALIZE MOVIE DATA
// ========================================

function normalizeMovie(movie) {

    return {
        id: movie.id,
        title: movie.title || movie.name || "Unknown Title",

        year: (
            movie.release_date ||
            movie.first_air_date ||
            ""
        ).slice(0, 4),

        rating: movie.vote_average
            ? movie.vote_average.toFixed(1)
            : "Not rated",

        overview: movie.overview || "No overview available.",
        poster: movie.poster_path,
        mediaType: movie.media_type || "movie"
    };
}


// ========================================
// 8. MOVIE POSTER URL
// ========================================

function getPoster(path) {

    return path
        ? IMAGE_BASE + path
        :"./assets/image/poster-placeholder.svg";
}


// ========================================
// 9. CREATE MOVIE CARD
// ========================================

function createMovieCard(movie) {

    const card = document.createElement("article");

    card.className = "movie-card";
    card.tabIndex = 0;

    const poster = document.createElement("img");

    poster.src = getPoster(movie.poster);
    poster.alt = movie.title + " poster";
    poster.loading = "lazy";

    poster.onerror = () => {
        poster.onerror = null;
        poster.src =
            "https://placehold.co/300x450/292933/ffffff?text=No+Poster";
    };

    const title = document.createElement("h4");
    title.textContent = movie.title;

    const year = document.createElement("p");
    year.textContent = "Year: " + (movie.year || "Unknown");

    const rating = document.createElement("p");
    rating.textContent = "⭐ " + movie.rating;

    card.append(poster, title, year, rating);

    const watchlistButton = document.createElement("button");

    watchlistButton.type = "button";
    watchlistButton.className = "watchlist-add-button";

    watchlistButton.textContent = isInWatchlist(movie)
        ? "Added to Watchlist"
        : "＋ Add to Watchlist";

    watchlistButton.addEventListener("click", (event) => {

        event.stopPropagation();

        if (isInWatchlist(movie)) {
            showError("This title is already in your watchlist.");
            return;
        }

        addToWatchlist(movie);
        watchlistButton.textContent = "Added to Watchlist";
        showError("");

    });

    card.appendChild(watchlistButton);

    card.addEventListener("click", () => {
        openMovieDetails(movie);
    });

    card.addEventListener("keydown", (event) => {

        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openMovieDetails(movie);
        }

    });

    return card;
}


// ========================================
// 10. DISPLAY HOME PAGE MOVIES
// ========================================

function displayMovies(container, movies) {

    container.replaceChildren();

    movies.forEach(item => {
        const movie = normalizeMovie(item);
        container.appendChild(createMovieCard(movie));
    });

}


// ========================================
// 11. HOME PAGE SKELETON LOADING
// ========================================

(function addSkeletonStyles() {

    if (document.getElementById("homeSkeletonStyles")) {
        return;
    }

    const style = document.createElement("style");

    style.id = "homeSkeletonStyles";

    style.textContent = `
        @keyframes homeSkeletonShimmer {
            0% { background-position: -450px 0; }
            100% { background-position: 450px 0; }
        }

        .home-skeleton-card {
            flex: 0 0 210px;
            min-width: 180px;
            overflow: hidden;
            border-radius: 12px;
            padding: 10px;
            background: #1c1c24;
            border: 1px solid #30303a;
        }

        .home-skeleton-poster,
        .home-skeleton-line {
            background: linear-gradient(
                90deg,
                #292933 25%,
                #3a3a46 37%,
                #292933 63%
            );
            background-size: 900px 100%;
            animation: homeSkeletonShimmer 1.4s ease-in-out infinite;
            border-radius: 7px;
        }

        .home-skeleton-poster {
            width: 100%;
            aspect-ratio: 2 / 3;
            margin-bottom: 12px;
        }

        .home-skeleton-line {
            height: 13px;
            margin: 9px 0;
        }

        .home-skeleton-line.short {
            width: 58%;
        }
    `;

    document.head.appendChild(style);

})();


function showHomeSkeletons() {

    const homeRows = [
        trendingMovies,
        topRatedMovies,
        nowPlayingMovies,
        upcomingMovies
    ];

    homeRows.forEach(container => {

        if (!container) return;

        container.replaceChildren();

        for (let index = 0; index < 6; index++) {

            const skeletonCard = document.createElement("div");
            skeletonCard.className = "home-skeleton-card";
            skeletonCard.setAttribute("aria-hidden", "true");

            const poster = document.createElement("div");
            poster.className = "home-skeleton-poster";

            const titleLine = document.createElement("div");
            titleLine.className = "home-skeleton-line";

            const detailLine = document.createElement("div");
            detailLine.className = "home-skeleton-line short";

            skeletonCard.append(poster, titleLine, detailLine);
            container.appendChild(skeletonCard);

        }

    });

}


function clearHomeSkeletons() {

    document.querySelectorAll(".home-skeleton-card").forEach(card => {
        card.remove();
    });

}


// ========================================
// 12. LOAD HOME PAGE MOVIES
// ========================================

async function getTamilDiscoverMovies(params = {}) {

    const data = await tmdb("/discover/movie", {
        with_original_language: "ta",
        include_adult: false,
        page: 1,
        ...params
    });

    return (data.results || []).filter(movie =>
        movie.original_language === "ta"
    );

}


async function getTamilTrendingMovies() {

    const pages = await Promise.all(
        [1, 2, 3, 4, 5].map(page =>
            tmdb("/trending/movie/week", { page })
        )
    );

    const trendingTamil = [];
    const seen = new Set();

    pages.forEach(pageData => {

        (pageData.results || []).forEach(movie => {

            if (
                movie.original_language === "ta" &&
                !seen.has(movie.id)
            ) {
                seen.add(movie.id);
                trendingTamil.push(movie);
            }

        });

    });

    if (trendingTamil.length < 10) {

        const popularTamil = await getTamilDiscoverMovies({
            sort_by: "popularity.desc",
            region: "IN"
        });

        popularTamil.forEach(movie => {

            if (!seen.has(movie.id)) {
                seen.add(movie.id);
                trendingTamil.push(movie);
            }

        });

    }

    return trendingTamil.slice(0, 20);

}


async function loadHomeMovies() {

    loading.hidden = false;
    errorMessage.textContent = "";

    showHomeSkeletons();

    try {

        const today = new Date();

        const todayString = [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, "0"),
            String(today.getDate()).padStart(2, "0")
        ].join("-");

        const pastDate = new Date(today);
        pastDate.setDate(pastDate.getDate() - 90);

        const pastDateString = [
            pastDate.getFullYear(),
            String(pastDate.getMonth() + 1).padStart(2, "0"),
            String(pastDate.getDate()).padStart(2, "0")
        ].join("-");

        const futureDate = new Date(today);
        futureDate.setDate(futureDate.getDate() + 365);

        const futureDateString = [
            futureDate.getFullYear(),
            String(futureDate.getMonth() + 1).padStart(2, "0"),
            String(futureDate.getDate()).padStart(2, "0")
        ].join("-");

        const [
            trendingTamil,
            topRatedTamil,
            nowPlayingTamil,
            upcomingTamil
        ] = await Promise.all([

            getTamilTrendingMovies(),

            getTamilDiscoverMovies({
                sort_by: "vote_average.desc",
                "vote_count.gte": 50,
                region: "IN"
            }),

            getTamilDiscoverMovies({
                sort_by: "popularity.desc",
                region: "IN",
                with_release_type: "2|3",
                "release_date.gte": pastDateString,
                "release_date.lte": todayString
            }),

            getTamilDiscoverMovies({
                sort_by: "popularity.desc",
                region: "IN",
                with_release_type: "2|3",
                "release_date.gte": todayString,
                "release_date.lte": futureDateString
            })

        ]);

        displayMovies(trendingMovies, trendingTamil);
        displayMovies(topRatedMovies, topRatedTamil);
        displayMovies(nowPlayingMovies, nowPlayingTamil);
        displayMovies(upcomingMovies, upcomingTamil);

        [
            [trendingMovies, "No Tamil trending movies found right now."],
            [topRatedMovies, "No Tamil top-rated movies found."],
            [nowPlayingMovies, "No Tamil movies currently playing."],
            [upcomingMovies, "No upcoming Tamil movies found."]
        ].forEach(([container, message]) => {

            if (container && container.children.length === 0) {

                const emptyMessage = document.createElement("p");
                emptyMessage.className = "empty-message";
                emptyMessage.textContent = message;

                container.appendChild(emptyMessage);

            }

        });

    } catch (error) {

        clearHomeSkeletons();
        showError(error.message);

        console.error("Home Page Error:", error);

    } finally {

        clearHomeSkeletons();
        loading.hidden = true;

    }

}


// ========================================
// 13. INITIALIZE APPLICATION
// ========================================


function initializeApp() {

    loadHomeMovies();
    renderWatchlist();

    // Load missing runtime for watched movies
    watchlist.forEach(item => {

        if (
            item.status === "watched" &&
            !Number(item.runtime)
        ) {
            loadWatchTime(item);
        }

    });

}



// ========================================
// 14. MOVIE AND TV SHOW DETAILS
// ========================================

async function openMovieDetails(movie) {

    movieDetails.textContent = "Loading details...";

    closeDialog.textContent = "×";
    closeDialog.hidden = false;

    if (!movieDialog.open) {
        movieDialog.showModal();
    }

    try {

        const isTV = movie.mediaType === "tv";

        const endpoint = isTV
            ? "/tv/" + movie.id
            : "/movie/" + movie.id;

        const [movieData, credits, videos] = await Promise.all([
            tmdb(endpoint),
            tmdb(endpoint + "/credits"),
            tmdb(endpoint + "/videos")
        ]);

        movieDetails.replaceChildren();

        const title = document.createElement("h2");
        title.textContent =
            movieData.title || movieData.name || movie.title;

        // Backdrop image
        const backdrop = document.createElement("div");
        backdrop.className = "detail-backdrop";

        if (movieData.backdrop_path) {
            backdrop.style.backgroundImage =
                `linear-gradient(to right, rgba(9,39,71,0.15), rgba(9,39,71,0.02)),
                 url("https://image.tmdb.org/t/p/w1280${movieData.backdrop_path}")`;
        }

        // Main horizontal layout
        const layout = document.createElement("div");
        layout.className = "detail-layout";

        const poster = document.createElement("img");
        poster.className = "detail-poster";
        poster.src = getPoster(movieData.poster_path);
        poster.alt = title.textContent + " poster";

        const info = document.createElement("div");
        info.className = "detail-info";

        const overview = document.createElement("p");
        overview.className = "detail-overview";
        overview.textContent =
            movieData.overview || "No overview available.";

        const rating = document.createElement("p");
        rating.textContent = "⭐ Rating: " +
            (movieData.vote_average
                ? movieData.vote_average.toFixed(1)
                : "Not available");

        const release = document.createElement("p");
        release.textContent = "📅 Release: " +
            (movieData.release_date ||
             movieData.first_air_date || "N/A");

        const genres = document.createElement("p");
        genres.textContent = "🎭 " +
            ((movieData.genres || [])
                .map(g => g.name).join(", ") || "N/A");

        const runtimeValue = isTV
            ? (movieData.episode_run_time || [])[0] || 0
            : movieData.runtime || 0;

        const runtime = document.createElement("p");
        runtime.textContent = "⏱ Runtime: " +
            (runtimeValue ? runtimeValue + " min" : "N/A");

        info.append(overview, rating, release, genres, runtime);
        layout.append(poster, info);

        // Cast
        const cast = document.createElement("p");
        cast.className = "detail-cast";
        cast.textContent = "Cast: " +
            ((credits.cast || []).slice(0, 5)
                .map(person => person.name)
                .join(", ") || "Not available");

        // Buttons container
        const actions = document.createElement("div");
        actions.className = "detail-actions";

        // Trailer
        const trailerVideo =
            (videos.results || []).find(v =>
                v.site === "YouTube" &&
                v.type === "Trailer" &&
                v.official
            ) ||
            (videos.results || []).find(v =>
                v.site === "YouTube" &&
                v.type === "Trailer"
            );

        const trailer = document.createElement("a");
        trailer.textContent = "▶ Trailer";
        trailer.className = "detail-trailer";

        if (trailerVideo && trailerVideo.key) {

            trailer.href =
                "https://www.youtube.com/watch?v=" +
                encodeURIComponent(trailerVideo.key);

            trailer.target = "_blank";
            trailer.rel = "noopener noreferrer";

        } else {
            trailer.textContent = "Trailer unavailable";
            trailer.classList.add("unavailable");
        }

        const fullMovie = {
            ...movie,
            title: title.textContent,
            poster: movieData.poster_path,
            overview: movieData.overview || "",
            year: (
                movieData.release_date ||
                movieData.first_air_date ||
                movie.year || ""
            ).slice(0, 4)
        };

        // Watchlist button
        const addButton = document.createElement("button");
        addButton.type = "button";

        function refreshButtons() {

            const saved = watchlist.find(item =>
                getWatchlistKey(item) === getWatchlistKey(movie)
            );

            addButton.textContent = saved
                ? "✓ In Watchlist"
                : "+ Watchlist";

            addButton.disabled = !!saved;

            watchedButton.textContent =
                saved && saved.status === "watched"
                    ? "✓ Watched"
                    : "✓ Mark Watched";

            watchedButton.disabled =
                !!saved && saved.status === "watched";
        }

        addButton.addEventListener("click", () => {

            addToWatchlist(fullMovie, runtimeValue);
            refreshButtons();

        });

        // Mark as Watched button
        const watchedButton = document.createElement("button");
        watchedButton.type = "button";

        watchedButton.addEventListener("click", () => {

            if (!isInWatchlist(fullMovie)) {
                addToWatchlist(fullMovie, runtimeValue);
            }

            const key = getWatchlistKey(fullMovie);

            updateWatchlistItem(key, "status", "watched");

            const saved = watchlist.find(item =>
                getWatchlistKey(item) === key
            );

            if (saved && runtimeValue) {
                saved.runtime = Number(runtimeValue);
                saveWatchlist();
            }

            renderWatchlist();
            refreshButtons();

        });

        refreshButtons();

        actions.append(trailer, addButton, watchedButton);

        movieDetails.append(
            title,
            backdrop,
            layout,
            cast,
            actions
        );

    } catch (error) {

        movieDetails.textContent =
            "Unable to load details. " + error.message;

        console.error("Details Error:", error);
    }
}


// ========================================
// 15. CLOSE MOVIE DETAILS
// ========================================

closeDialog.addEventListener("click", () => {

    movieDialog.close();

});


// ========================================
// 16. ADVANCED MOVIE SEARCH
// ========================================

async function searchMovies(page = 1) {

    const query = searchInput.value.trim();

    const type = typeFilter.value;
    const year = yearFilter.value;
    const rating = ratingFilter.value;
    const language = languageFilter.value;

    if (!query) {

        searchResults.textContent = "Please enter a movie name.";
        loadMoreBtn.hidden = true;

        return;

    }

    if (searchController) {
    searchController.abort();
}

searchController = new AbortController();

const currentController = searchController;

const requestId = ++searchRequestId;

    const params = {
        query: query,
        page: page,
        include_adult: false
    };

    if (year) {

        params[
            type === "movie"
                ? "primary_release_year"
                : "first_air_date_year"
        ] = year;

    }

    const endpoint = type === "movie"
        ? "/search/movie"
        : "/search/tv";

    loading.hidden = false;
    errorMessage.textContent = "";

    searchForm.querySelector(
        'button[type="submit"]'
    ).disabled = true;

    if (page === 1) {

        searchResults.replaceChildren();
        loadMoreBtn.hidden = true;

    }

    try {

       const data = await tmdb(endpoint, params, {
    signal: currentController.signal
});

        if (requestId !== searchRequestId) {
            return;
        }

        currentSearchPage = data.page;
        totalSearchPages = data.total_pages;

        const filteredResults = data.results.filter(item => {

            const matchesRating =
                !rating ||
                Number(item.vote_average || 0) >= Number(rating);

            const matchesLanguage =
                !language ||
                item.original_language === language;

            return matchesRating && matchesLanguage;

        });

        if (filteredResults.length === 0) {

            if (page === 1) {

                searchResults.textContent =
                    currentSearchPage < totalSearchPages
                        ? "No matching movies on this page. Try Load More."
                        : "No matching movies found.";

            }

            loadMoreBtn.hidden =
                currentSearchPage >= totalSearchPages;

            return;

        }

        filteredResults.forEach(item => {

            item.media_type = type;

            const movie = normalizeMovie(item);
            const card = createMovieCard(movie);

            searchResults.appendChild(card);

        });

        loadMoreBtn.hidden =
            currentSearchPage >= totalSearchPages;

    } catch (error) {
        if (error.name === "AbortError") {
    return;
}

        if (requestId === searchRequestId) {

            searchResults.textContent =
                "Unable to search movies. " + error.message;

            loadMoreBtn.hidden = true;

            console.error("Search Error:", error);

        }

    } finally {

        if (requestId === searchRequestId) {

            loading.hidden = true;

            searchForm.querySelector(
                'button[type="submit"]'
            ).disabled = false;

        }

    }

}


// ========================================
// 17. SEARCH FORM SUBMIT
// ========================================

searchForm.addEventListener("submit", function(event) {

    event.preventDefault();

    clearTimeout(searchTimer);
    searchMovies(1);

});


// ========================================
// 18. DEBOUNCE SEARCH
// ========================================

function debounceSearch() {

    clearTimeout(searchTimer);

    if (!searchInput.value.trim()) {

        ++searchRequestId;

        searchResults.replaceChildren();
        loadMoreBtn.hidden = true;
        loading.hidden = true;

        return;

    }

    searchTimer = setTimeout(() => {
        searchMovies(1);
    }, 500);

}


// ========================================
// 19. AUTOMATIC SEARCH WHILE TYPING
// ========================================

searchInput.addEventListener("input", debounceSearch);


// ========================================
// 20. FILTER CHANGE EVENTS
// ========================================

yearFilter.addEventListener("change", debounceSearch);
typeFilter.addEventListener("change", debounceSearch);
ratingFilter.addEventListener("change", debounceSearch);
languageFilter.addEventListener("change", debounceSearch);


// ========================================
// 21. LOAD MORE PAGINATION
// ========================================

loadMoreBtn.addEventListener("click", function() {

    if (currentSearchPage < totalSearchPages) {
        searchMovies(currentSearchPage + 1);
    }

});


// ========================================
// 22. WATCHLIST - LOCAL STORAGE
// ========================================

function loadWatchlist() {

    try {

        const saved = localStorage.getItem("cinescopeWatchlist");
        const parsed = saved ? JSON.parse(saved) : [];

        return Array.isArray(parsed) ? parsed : [];

    } catch (error) {

        console.error("Unable to load watchlist:", error);
        return [];

    }

}


function saveWatchlist() {

    try {

        localStorage.setItem(
            "cinescopeWatchlist",
            JSON.stringify(watchlist)
        );

    } catch (error) {

        showError(
            "Unable to save watchlist. Browser storage may be full or disabled."
        );

        console.error("Watchlist Save Error:", error);

    }

}


function getWatchlistKey(movie) {

    return String(movie.mediaType || "movie") +
        "-" +
        String(movie.id);

}


function isInWatchlist(movie) {

    const key = getWatchlistKey(movie);

    return watchlist.some(item =>
        getWatchlistKey(item) === key
    );

}


function addToWatchlist(movie, runtime = 0) {

    if (!movie || !movie.id || isInWatchlist(movie)) {
        return;
    }

    watchlist.unshift({

        id: movie.id,
        title: movie.title || "Unknown Title",
        year: movie.year || "",
        rating: movie.rating || "Not rated",
        overview: movie.overview || "",
        poster: movie.poster || null,
        mediaType: movie.mediaType || "movie",
        status: "plan",
        userRating: 0,
        notes: "",
        runtime: Number(runtime) || 0,
        addedAt: Date.now()

    });

    saveWatchlist();
    renderWatchlist();

}


function removeFromWatchlist(movieKey) {

    watchlist = watchlist.filter(
        item => getWatchlistKey(item) !== movieKey
    );

    saveWatchlist();
    renderWatchlist();

}


function updateWatchlistItem(movieKey, property, value) {

    const item = watchlist.find(
        movie => getWatchlistKey(movie) === movieKey
    );

    if (!item) return;

    item[property] = value;

    saveWatchlist();
    updateWatchlistStatistics();

}


async function loadWatchTime(item) {

    if (item.runtime > 0) {
        return item.runtime;
    }

    try {

        const endpoint = item.mediaType === "tv"
            ? "/tv/" + item.id
            : "/movie/" + item.id;

        const details = await tmdb(endpoint);

        const runtime = item.mediaType === "tv"
            ? Number((details.episode_run_time || [])[0] || 0)
            : Number(details.runtime || 0);

        item.runtime = runtime;

        saveWatchlist();
        updateWatchlistStatistics();

        return runtime;

    } catch (error) {

        console.error("Watch time lookup failed:", error);
        return 0;

    }

}


// ========================================
// 23. RENDER WATCHLIST
// ========================================

function renderWatchlist() {

    if (!watchlistItems) return;

    watchlistItems.replaceChildren();

    const minimumRating = watchlistRatingFilter
        ? Number(watchlistRatingFilter.value || 0)
        : 0;

    let visibleItems = watchlist.filter(item => {

        const matchesStatus =
            activeWatchlistStatus === "all" ||
            item.status === activeWatchlistStatus;

        const matchesRating =
            Number(item.userRating || 0) >= minimumRating;

        return matchesStatus && matchesRating;

    });

    if (watchlistSort && watchlistSort.value === "title") {

        visibleItems.sort((a, b) =>
            a.title.localeCompare(b.title)
        );

    } else if (watchlistSort && watchlistSort.value === "rating") {

        visibleItems.sort((a, b) =>
            Number(b.userRating || 0) - Number(a.userRating || 0)
        );

    } else {

        visibleItems.sort((a, b) =>
            Number(b.addedAt || 0) - Number(a.addedAt || 0)
        );

    }

    if (visibleItems.length === 0) {

        const emptyMessage = document.createElement("p");

        emptyMessage.className = "watchlist-empty";

        emptyMessage.textContent = watchlist.length === 0
            ? "Your watchlist is empty. Add movies using the Add to Watchlist button."
            : "No titles match this status or rating filter.";

        watchlistItems.appendChild(emptyMessage);

    } else {

        visibleItems.forEach(item => {

            const movieKey = getWatchlistKey(item);

            const card = document.createElement("article");
            card.className = "watchlist-item";

            const poster = document.createElement("img");

            poster.src = getPoster(item.poster);
            poster.alt = item.title + " poster";
            poster.loading = "lazy";

            poster.onerror = () => {
                poster.onerror = null;
                poster.src =
                    "https://placehold.co/300x450/292933/ffffff?text=No+Poster";
            };

            const title = document.createElement("h4");
            title.textContent = item.title;

            const year = document.createElement("p");
            year.textContent = "Year: " + (item.year || "Unknown");

            const statusLabel = document.createElement("label");
            statusLabel.textContent = "Watch status";

            const statusSelect = document.createElement("select");

            statusSelect.setAttribute(
                "aria-label",
                "Watch status for " + item.title
            );

            [
                ["plan", "Plan to Watch"],
                ["watching", "Watching"],
                ["watched", "Watched"]
            ].forEach(([value, labelText]) => {

                const option = document.createElement("option");

                option.value = value;
                option.textContent = labelText;

                statusSelect.appendChild(option);

            });

            statusSelect.value = item.status || "plan";

            statusSelect.addEventListener("change", async () => {

                updateWatchlistItem(
                    movieKey,
                    "status",
                    statusSelect.value
                );

                if (statusSelect.value === "watched" && !item.runtime) {
                    await loadWatchTime(item);
                }

                updateWatchlistStatistics();

            });

            statusLabel.appendChild(statusSelect);

            const ratingLabel = document.createElement("label");
            ratingLabel.textContent = "Your rating";

            const ratingContainer = document.createElement("div");

            ratingContainer.className = "watchlist-rating";

            ratingContainer.setAttribute(
                "aria-label",
                "Rate " + item.title
            );

            for (let star = 1; star <= 5; star++) {

                const starButton = document.createElement("button");

                starButton.type = "button";

                starButton.className =
                    star <= Number(item.userRating || 0)
                        ? "selected"
                        : "";

                starButton.textContent = "★";

                starButton.setAttribute(
                    "aria-label",
                    "Rate " + star + " out of 5"
                );

                starButton.setAttribute(
                    "aria-pressed",
                    String(star === Number(item.userRating || 0))
                );

                starButton.addEventListener("click", () => {

                    updateWatchlistItem(
                        movieKey,
                        "userRating",
                        star
                    );

                    renderWatchlist();

                });

                ratingContainer.appendChild(starButton);

            }

            ratingLabel.appendChild(ratingContainer);

            const notesLabel = document.createElement("label");
            notesLabel.textContent = "Personal notes";

            const notes = document.createElement("textarea");

            notes.value = item.notes || "";
            notes.placeholder = "Write your thoughts about this title...";

            notes.setAttribute(
                "aria-label",
                "Personal notes for " + item.title
            );

            notes.addEventListener("change", () => {

                updateWatchlistItem(
                    movieKey,
                    "notes",
                    notes.value
                );

            });

            notesLabel.appendChild(notes);

            const removeButton = document.createElement("button");

            removeButton.type = "button";
            removeButton.className = "watchlist-remove";
            removeButton.textContent = "Remove";

            removeButton.addEventListener("click", () => {
                removeFromWatchlist(movieKey);
            });

            card.append(
                poster,
                title,
                year,
                statusLabel,
                ratingLabel,
                notesLabel,
                removeButton
            );

            watchlistItems.appendChild(card);

        });

    }

    updateWatchlistStatistics();

}


// ========================================
// 24. WATCHLIST STATISTICS
// ========================================


function updateWatchlistStatistics() {

    const watchedItems = watchlist.filter(
        item => item.status === "watched"
    );

    const planItems = watchlist.filter(
        item => item.status === "plan"
    );

    const watchingItems = watchlist.filter(
        item => item.status === "watching"
    );

    const ratedItems = watchedItems.filter(
        item => Number(item.userRating || 0) > 0
    );

    const average = ratedItems.length
        ? ratedItems.reduce(
            (total, item) => total + Number(item.userRating),
            0
        ) / ratedItems.length
        : 0;

    const totalMinutes = watchedItems.reduce(
        (total, item) => total + Number(item.runtime || 0),
        0
    );

    if (watchedCount) {
        watchedCount.textContent = watchedItems.length;
    }

    if (planCount) {
        planCount.textContent = planItems.length;
    }

    if (watchingCount) {
        watchingCount.textContent = watchingItems.length;
    }

    if (averageRating) {
        averageRating.textContent = average
            ? average.toFixed(1) + " / 5"
            : "Not rated";
    }

    if (totalWatchTime) {

        const hours = totalMinutes / 60;

        totalWatchTime.textContent = hours
            ? hours.toFixed(1) + " hours"
            : "0 hours";

    }

}



// ========================================
// 25. WATCHLIST FILTER EVENTS
// ========================================

document.querySelectorAll(".watchlist-tabs button").forEach(button => {

    button.addEventListener("click", () => {

        activeWatchlistStatus = button.dataset.status;

        renderWatchlist();

    });

});


if (watchlistRatingFilter) {
    watchlistRatingFilter.addEventListener("change", renderWatchlist);
}

if (watchlistSort) {
    watchlistSort.addEventListener("change", renderWatchlist);
}


// ========================================
// 26. APPLICATION READY
// ========================================

console.log("Cineverse Movie Search App Ready!");


// ========================================
// 27. PERSONALIZED MOVIE RECOMMENDATIONS
// ========================================

(function addPersonalizedRecommendations() {

    let recommendationSection =
        document.getElementById("recommendations");

    let recommendationMessage =
        document.getElementById("recommendationMessage");

    let recommendedMovies =
        document.getElementById("recommendedMovies");

    let refreshRecommendations =
        document.getElementById("refreshRecommendations");

    if (!recommendationSection) {

        recommendationSection = document.createElement("section");
        recommendationSection.id = "recommendations";

        const heading = document.createElement("h2");
        heading.textContent = "Recommended For You";

        recommendationMessage = document.createElement("p");
        recommendationMessage.id = "recommendationMessage";

        recommendedMovies = document.createElement("div");
        recommendedMovies.id = "recommendedMovies";
        recommendedMovies.className = "movie-row";

        refreshRecommendations = document.createElement("button");

        refreshRecommendations.type = "button";
        refreshRecommendations.id = "refreshRecommendations";
        refreshRecommendations.textContent = "Refresh Recommendations";

        recommendationSection.append(
            heading,
            recommendationMessage,
            recommendedMovies,
            refreshRecommendations
        );

        const upcomingSection = upcomingMovies
            ? upcomingMovies.closest("section") || upcomingMovies.parentElement
            : null;

        if (upcomingSection) {

            upcomingSection.insertAdjacentElement(
                "afterend",
                recommendationSection
            );

        } else {

            document.querySelector("main")?.appendChild(
                recommendationSection
            );

        }

    }

    recommendationMessage = recommendationMessage ||
        document.getElementById("recommendationMessage");

    recommendedMovies = recommendedMovies ||
        document.getElementById("recommendedMovies");

    refreshRecommendations = refreshRecommendations ||
        document.getElementById("refreshRecommendations");

    if (
        !recommendationMessage ||
        !recommendedMovies ||
        !refreshRecommendations
    ) {

        console.error(
            "Recommendations section elements are missing from index.html."
        );

        return;

    }

    let recommendationRequestId = 0;
    let recommendationPage = 1;


    async function loadRecommendations(page = 1) {

        const requestId = ++recommendationRequestId;

        recommendedMovies.replaceChildren();


        try {

            // Get genre information from watchlist titles.

            const sourceItems = watchlist.slice(0, 5);

            const sourceData = await Promise.all(
                sourceItems.map(async item => {

                    const mediaType =
                        item.mediaType === "tv" ? "tv" : "movie";

                    const details = await tmdb(
                        "/" + mediaType + "/" + item.id
                    );

                    return {
                        item,
                        mediaType,
                        genreIds: (details.genres || []).map(
                            genre => genre.id
                        )
                    };

                })
            );

            if (requestId !== recommendationRequestId) return;

            const validSources = sourceData.filter(
                source => source.genreIds.length > 0
            );

            if (!validSources.length) {

                return;

            }

            // TMDB Recommendations API.

            const recommendationResponses = await Promise.all(
                validSources.map(source =>

                    tmdb(
                        "/" +
                        source.mediaType +
                        "/" +
                        source.item.id +
                        "/recommendations"
                    ).then(response => ({
                        source,
                        results: response.results || []
                    }))

                )
            );

            if (requestId !== recommendationRequestId) return;

            const candidates = [];

            recommendationResponses.forEach(({ source, results }) => {

                results.forEach(item => {

                    const candidateGenres = item.genre_ids || [];

                    const sharesGenre = candidateGenres.some(
                        genreId => source.genreIds.includes(genreId)
                    );

                    // Only Tamil titles sharing the source genre.

                    if (
                        item.original_language === "ta" &&
                        sharesGenre
                    ) {

                        candidates.push({
                            ...item,
                            media_type: source.mediaType
                        });

                    }

                });

            });

            // Remove duplicates and watchlist titles.

            const uniqueRecommendations = [];
            const seenKeys = new Set();

            candidates.forEach(item => {

                const mediaType = item.media_type || "movie";

                const key = mediaType + "-" + item.id;

                const alreadySaved = watchlist.some(savedItem =>
                    getWatchlistKey(savedItem) === key
                );

                if (!seenKeys.has(key) && !alreadySaved) {

                    seenKeys.add(key);
                    uniqueRecommendations.push(item);

                }

            });

            uniqueRecommendations.sort((a, b) =>
                Number(b.vote_average || 0) -
                Number(a.vote_average || 0)
            );

            const finalRecommendations =
                uniqueRecommendations.slice(0, 15);

            if (!finalRecommendations.length) {

                recommendationMessage.textContent =
                    "No Tamil genre-based recommendations found. Try adding different movies to your watchlist.";

                return;

            }

            finalRecommendations.forEach(item => {

                const movie = normalizeMovie(item);

                movie.mediaType = item.media_type || "movie";

                recommendedMovies.appendChild(
                    createMovieCard(movie)
                );

            });

        } catch (error) {

            if (requestId === recommendationRequestId) {

                recommendationMessage.textContent =
                    "Unable to load recommendations. Please try again.";

                console.error("Recommendation Error:", error);

            }

        }

    }


    refreshRecommendations.addEventListener(
        "click",
        loadRecommendations
    );


    // Refresh after adding a movie.

    const originalAddToWatchlist = addToWatchlist;

    addToWatchlist = function(movie, runtime = 0) {

        originalAddToWatchlist(movie, runtime);
        loadRecommendations();

    };


    // Refresh after removing a movie.

    const originalRemoveFromWatchlist = removeFromWatchlist;

    removeFromWatchlist = function(movieKey) {

        originalRemoveFromWatchlist(movieKey);
        loadRecommendations();

    };


    loadRecommendations();

})();
// ========================================
// HERO SEARCH CONNECTION
// ========================================

const heroSearchForm =
    document.getElementById("heroSearchForm");

const heroSearchInput =
    document.getElementById("heroSearchInput");

if (heroSearchForm && heroSearchInput) {

    heroSearchForm.addEventListener("submit", function(event) {

        event.preventDefault();

        const query = heroSearchInput.value.trim();

        if (!query) return;

        searchInput.value = query;

        document.getElementById("search").scrollIntoView({
            behavior: "smooth"
        });

        searchForm.requestSubmit();

    });

}