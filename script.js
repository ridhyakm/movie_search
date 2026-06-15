const API_KEY = '8feb187c'; 
const BASE_URL = `https://www.omdbapi.com/?apikey=${API_KEY}`;

// Application State
let currentMovies = [];
let favorites = JSON.parse(localStorage.getItem('flickFinderFavs')) || [];
let currentSearch = 'Marvel';
let currentType = 'all'; 
let showingFavoritesView = false;

// DOM Selectors
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const movieGrid = document.getElementById('movie-grid');
const statusContainer = document.getElementById('status-container');
const statusText = document.getElementById('status-text');
const themeToggle = document.getElementById('theme-toggle');
const filterBtns = document.querySelectorAll('.filter-btn');
const favCountEl = document.getElementById('fav-count');
const viewFavsBtn = document.getElementById('view-favorites-btn');
const movieModal = document.getElementById('movie-modal');
const modalBody = document.getElementById('modal-body');
const closeModalBtn = document.querySelector('.close-modal');

// Init Event Listeners
searchForm.addEventListener('submit', handleSearch);
themeToggle.addEventListener('click', toggleTheme);
viewFavsBtn.addEventListener('click', toggleFavoritesView);
closeModalBtn.addEventListener('click', closeModal);
window.addEventListener('click', (e) => { if(e.target === movieModal) closeModal(); });

filterBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        filterBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentType = e.target.dataset.type;
        showingFavoritesView = false;
        fetchMovies(currentSearch);
    });
});

// App Startup Load
window.addEventListener('DOMContentLoaded', () => {
    updateFavCount();
    fetchMovies(currentSearch);
});

/* --- Feature: API Fetching with Content Filters --- */
async function handleSearch(e) {
    e.preventDefault();
    const query = searchInput.value.trim();
    if (query) {
        currentSearch = query;
        showingFavoritesView = false;
        fetchMovies(query);
    }
}

async function fetchMovies(searchQuery) {
    showLoading();
    movieGrid.innerHTML = '';

    try {
        // Append dynamic type filters (Movie/Series) if targeted
        let typeParam = currentType !== 'all' ? `&type=${currentType}` : '';
        const response = await fetch(`${BASE_URL}&s=${encodeURIComponent(searchQuery)}${typeParam}`);
        const data = await response.json();

        if (data.Response === "True") {
            const detailPromises = data.Search.slice(0, 10).map(movie => fetchMovieDetails(movie.imdbID));
            currentMovies = await Promise.all(detailPromises);
            hideStatus();
            displayMovies(currentMovies);
        } else {
            showError(data.Error || "No results found matching filters!");
        }
    } catch (error) {
        showError("Network anomaly detected. Reset configuration.");
    }
}

async function fetchMovieDetails(imdbID) {
    const response = await fetch(`${BASE_URL}&i=${imdbID}&plot=full`);
    return await response.json();
}

/* --- Feature: Display Grid Cards with Heart Controls --- */
function displayMovies(moviesList) {
    if(moviesList.length === 0) {
        movieGrid.innerHTML = `<p style="grid-column: 1/-1; text-align:center; color: var(--text-muted);">No records here yet!</p>`;
        return;
    }

    movieGrid.innerHTML = moviesList.map(movie => {
        const poster = movie.Poster !== "N/A" ? movie.Poster : "https://via.placeholder.com/300x450?text=No+Poster";
        const rating = movie.imdbRating !== "N/A" ? movie.imdbRating : "N/A";
        const isFav = favorites.some(fav => fav.imdbID === movie.imdbID);

        return `
            <div class="movie-card" onclick="openDetailsModal('${movie.imdbID}')">
                <div class="poster-container">
                    <img src="${poster}" alt="${movie.Title}" loading="lazy">
                    <button class="fav-card-btn ${isFav ? 'favorited' : ''}" 
                            onclick="handleFavorite(event, '${movie.imdbID}')" 
                            title="Save Bookmark">
                        <i class="fa-solid fa-heart"></i>
                    </button>
                </div>
                <div class="movie-info">
                    <h3 class="movie-title">${movie.Title}</h3>
                    <div class="movie-meta">
                        <span class="year">${movie.Year}</span>
                        <span class="rating"><i class="fa-solid fa-star"></i> ${rating}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

/* --- Feature: Favorites Engine (Local Storage persistent) --- */
function handleFavorite(event, imdbID) {
    event.stopPropagation(); // Prevents clicking the card background details trigger
    
    const targetMovie = currentMovies.find(m => m.imdbID === imdbID) || favorites.find(m => m.imdbID === imdbID);
    const index = favorites.findIndex(fav => fav.imdbID === imdbID);

    if (index === -1) {
        favorites.push(targetMovie);
    } else {
        favorites.splice(index, 1);
    }

    localStorage.setItem('flickFinderFavs', JSON.stringify(favorites));
    updateFavCount();
    
    if (showingFavoritesView) {
        displayMovies(favorites);
    } else {
        displayMovies(currentMovies);
    }
}

function updateFavCount() {
    favCountEl.textContent = favorites.length;
}

function toggleFavoritesView() {
    showingFavoritesView = !showingFavoritesView;
    if (showingFavoritesView) {
        hideStatus();
        displayMovies(favorites);
    } else {
        fetchMovies(currentSearch);
    }
}

/* --- Feature: Extended Layout Lightbox Modal Window --- */
async function openDetailsModal(imdbID) {
    const movie = currentMovies.find(m => m.imdbID === imdbID) || favorites.find(m => m.imdbID === imdbID);
    if (!movie) return;

    const poster = movie.Poster !== "N/A" ? movie.Poster : "https://via.placeholder.com/300x450?text=No+Poster";
    
    modalBody.innerHTML = `
        <div class="modal-grid">
            <div class="modal-poster">
                <img src="${poster}" alt="${movie.Title}">
            </div>
            <div class="modal-details">
                <h2>${movie.Title}</h2>
                <p class="modal-tagline">${movie.Released} &bull; ${movie.Runtime}</p>
                
                <div class="modal-tags">
                    ${movie.Genre.split(',').map(g => `<span class="tag">${g.trim()}</span>`).join('')}
                    <span class="tag" style="background-color: #f59e0b; color: #000; font-weight: bold;">
                        <i class="fa-solid fa-star"></i> ${movie.imdbRating}
                    </span>
                </div>

                <p class="modal-plot">${movie.Plot !== "N/A" ? movie.Plot : "No description logs loaded."}</p>
                
                <div class="modal-meta-line"><strong>Director:</strong> ${movie.Director}</div>
                <div class="modal-meta-linestrong>Writers:</strong> ${movie.Writer}</div>
                <div class="modal-meta-line"><strong>Starring Cast:</strong> ${movie.Actors}</div>
                <div class="modal-meta-line"><strong>Awards:</strong> ${movie.Awards}</div>
            </div>
        </div>
    `;
    movieModal.classList.remove('hidden');
}

function closeModal() {
    movieModal.classList.add('hidden');
}

/* --- UI State Management Helpers --- */
function showLoading() { statusContainer.classList.remove('hidden'); document.querySelector('.spinner').classList.remove('hidden'); statusText.textContent = "Querying data libraries..."; }
function showError(msg) { statusContainer.classList.remove('hidden'); document.querySelector('.spinner').classList.add('hidden'); statusText.textContent = msg; }
function hideStatus() { statusContainer.classList.add('hidden'); }

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    themeToggle.querySelector('i').className = newTheme === 'dark' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
}