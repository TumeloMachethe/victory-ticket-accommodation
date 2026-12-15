/*
   ==============================================================
   VICTORY TICKET - SCRIPT (script.js)
   ==============================================================
   This file makes the website "do things":
     1. Light / dark mode button
     2. Phone menu (the burger button)
     3. Gentle fade-in when sections scroll into view
     4. Weather forecast on the home page
     5. Forms: sending applications
     6. Loading screen and loading shimmer
     7. Photo viewer (property pages)

   You only need to change things in the SETTINGS section below.
   Everything under it can be left alone.
   ==============================================================
*/


/* ==============================================================
   SETTINGS - THE ONLY PART YOU NORMALLY EDIT
   ============================================================== */

/*
   MAKE.COM WEBHOOK (optional)
   When you have a webhook link from Make.com, paste it between the quotes.
   Every form submission will then also be sent to Make.
   Leave it empty ('') to switch this off. Do not delete the line.
*/
// EDIT HERE
const MAKE_WEBHOOK_URL = '';

/*
   WHERE THE WEATHER FORECAST COMES FROM
   Name shown on the forecast card, plus the place's map coordinates.
   These are for Port Elizabeth.
*/
// EDIT HERE (only if the forecast should show a different city)
const WEATHER_PLACE_NAME = 'Port Elizabeth';
const WEATHER_LATITUDE = -33.965;
const WEATHER_LONGITUDE = 25.61;
const WEATHER_TIMEZONE = 'Africa/Johannesburg';
const WEATHER_DAYS = 5;

/*
   OTHER SETTINGS (normally left as they are)
*/
const THEME_STORAGE_KEY = 'vt-theme';          // name used to remember light / dark mode
const STAGGER_STEP_MS = 80;                    // gap between cards that fade in together (1000 = one second)
const STAGGER_MAX_STEPS = 5;                   // after this many cards the gap stops growing
const THANK_YOU_PAGE = 'thankyou.html';        // page shown after a form is sent
const EMAIL_PLACEHOLDER = 'vtaccommodation@gmail.com';   // safety check: a form still containing this text will not send
const LOADING_MIN_MS = 700;                    // the home page loading screen shows for at least this long
const LOADING_MAX_MS = 4000;                   // ...and never longer than this, even on a slow connection

/*
   WHERE ARE THE OTHER THINGS YOU MAY WANT TO EDIT?
   - The email that receives applications: it is the end of the "action" line
     of the form in apply.html (https://formsubmit.co/EMAIL).
   - The phone / WhatsApp number: search every file for 27714118448 and
     071 411 8448 and replace them (footer, rent page, property pages).
   - The list of properties: see HOW-TO-ADD-A-PROPERTY.txt. Properties are
     listed in index.html, properties.html and the dropdown in apply.html.
*/


/* ==============================================================
   1. LIGHT / DARK MODE
   Remembers the visitor's choice in their browser. The first time
   they visit, it starts in light mode.
   ============================================================== */

const rootElement = document.documentElement;
const themeButton = document.getElementById('theme');

// Switches the site to 'light' or 'dark', saves the choice and updates the button icon.
function setTheme(theme) {
    rootElement.dataset.theme = theme;

    try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (error) {
        // Some browsers block saving. That is fine, the theme still changes.
    }

    if (themeButton) {
        if (theme === 'dark') {
            themeButton.innerHTML = '<i class="fas fa-sun"></i>';
        } else {
            themeButton.innerHTML = '<i class="fas fa-moon"></i>';
        }
    }
}

// Looks up the theme saved earlier in this browser (or nothing if there is none).
function getSavedTheme() {
    try {
        return localStorage.getItem(THEME_STORAGE_KEY);
    } catch (error) {
        return undefined;
    }
}

// Swaps between light and dark when the button is pressed.
function toggleTheme() {
    if (rootElement.dataset.theme === 'dark') {
        setTheme('light');
    } else {
        setTheme('dark');
    }
}

// Works out which theme to start with: saved choice first, otherwise light.
function getStartingTheme() {
    const savedTheme = getSavedTheme();

    if (savedTheme) {
        return savedTheme;
    }

    // Light mode is the default. (To follow the visitor's phone setting instead,
    // put back: if (matchMedia('(prefers-color-scheme:dark)').matches) { return 'dark'; })
    return 'light';
}

setTheme(getStartingTheme());

if (themeButton) {
    themeButton.addEventListener('click', toggleTheme);
}


/* ==============================================================
   2. PHONE MENU (BURGER BUTTON)
   On phones the menu links are hidden. Tapping the burger shows
   them, and tapping a link hides them again.
   ============================================================== */

const menuLinks = document.querySelector('.links');
const burgerButton = document.getElementById('burger');

// Opens the menu if it is closed, closes it if it is open.
function toggleMenu() {
    menuLinks.classList.toggle('open');
}

// Closes the menu (used after a link is tapped).
function closeMenu() {
    menuLinks.classList.remove('open');
}

if (burgerButton && menuLinks) {
    burgerButton.addEventListener('click', toggleMenu);
}

if (menuLinks) {
    menuLinks.addEventListener('click', closeMenu);
}


/* ==============================================================
   3. FADE-IN WHEN SCROLLING
   Anything with class="rv" starts invisible and fades in the first
   time it comes into view. The animation is light so phones stay fast.
   ============================================================== */

// Called by the browser whenever watched items enter or leave the screen.
// Items that appear at the same moment are given a small delay one after another
// ("stagger"). The delay is removed again afterwards so hover effects stay snappy.
function revealItems(entries) {
    let position = 0;

    entries.forEach(function (entry) {
        if (entry.isIntersecting) {
            const item = entry.target;

            item.style.transitionDelay = (Math.min(position, STAGGER_MAX_STEPS) * STAGGER_STEP_MS) + 'ms';
            item.classList.add('in');
            position = position + 1;
            fadeInObserver.unobserve(item);

            setTimeout(function () {
                item.style.transitionDelay = '';
            }, 1200);
        }
    });
}

const fadeInObserver = new IntersectionObserver(revealItems, { threshold: 0.1 });

document.querySelectorAll('.rv').forEach(function (item) {
    fadeInObserver.observe(item);
});


/* ==============================================================
   4. WEATHER FORECAST (HOME PAGE ONLY)
   Fetches a free forecast from open-meteo.com and draws one card
   for "right now" plus one card for each coming day.
   The block with id="forecast" in index.html is where it appears.
   ============================================================== */

const forecastBox = document.getElementById('forecast');

// Turns Open-Meteo's weather code number into a word and an icon name.
// Returns [description, icon name from Font Awesome].
function describeWeather(code) {
    if (code === 0) {
        return ['Clear', 'sun'];
    }
    if (code < 3) {
        return ['Partly cloudy', 'cloud-sun'];
    }
    if (code < 4) {
        return ['Cloudy', 'cloud'];
    }
    if (code < 50) {
        return ['Fog', 'smog'];
    }
    if (code < 70) {
        return ['Rain', 'cloud-rain'];
    }
    if (code < 80) {
        return ['Snow', 'snowflake'];
    }
    if (code < 95) {
        return ['Showers', 'cloud-showers-heavy'];
    }
    return ['Storms', 'bolt'];
}

// Builds the web address that asks Open-Meteo for the forecast.
function buildForecastUrl() {
    return 'https://api.open-meteo.com/v1/forecast'
        + '?latitude=' + WEATHER_LATITUDE
        + '&longitude=' + WEATHER_LONGITUDE
        + '&current=temperature_2m,weather_code'
        + '&daily=weather_code,temperature_2m_max,temperature_2m_min'
        + '&timezone=' + encodeURIComponent(WEATHER_TIMEZONE)
        + '&forecast_days=' + WEATHER_DAYS;
}

// Makes the "right now" card.
function buildNowCard(data) {
    const description = describeWeather(data.current.weather_code)[0];
    const temperature = Math.round(data.current.temperature_2m);

    return '<div class="day now">'
        + '<small>Right now · ' + WEATHER_PLACE_NAME + '</small>'
        + '<b>' + temperature + '°C</b>'
        + description
        + '</div>';
}

// Makes the card for one coming day. dayNumber 0 is today.
function buildDayCard(data, dayNumber) {
    const date = data.daily.time[dayNumber];
    const icon = describeWeather(data.daily.weather_code[dayNumber])[1];
    const high = Math.round(data.daily.temperature_2m_max[dayNumber]);
    const low = Math.round(data.daily.temperature_2m_min[dayNumber]);
    let dayName = 'Today';

    if (dayNumber > 0) {
        dayName = new Date(date).toLocaleDateString('en-ZA', { weekday: 'short' });
    }

    return '<div class="day">'
        + '<b>' + dayName + '</b>'
        + '<i class="fas fa-' + icon + '"></i>'
        + high + '° <small>/ ' + low + '°</small>'
        + '</div>';
}

// Puts the "right now" card and all the day cards onto the page.
function showForecast(data) {
    let html = buildNowCard(data);

    data.daily.time.forEach(function (date, dayNumber) {
        html += buildDayCard(data, dayNumber);
    });

    forecastBox.innerHTML = html;
}

// Shown if the forecast cannot be loaded (for example no internet).
function showForecastError() {
    forecastBox.innerHTML = '<p class="notice">Forecast unavailable right now.</p>';
}

// Starts the forecast download (only runs on pages that have the forecast box).
function loadForecast() {
    fetch(buildForecastUrl())
        .then(function (response) {
            return response.json();
        })
        .then(showForecast)
        .catch(showForecastError);
}

if (forecastBox) {
    loadForecast();
}


/* ==============================================================
   5. FORMS (APPLICATION FORM AND VIEWING REQUEST)
   Every form with the word "data-mail" in its HTML tag is handled here.
   The form is emailed by FormSubmit. If a Make.com webhook is set
   (see SETTINGS), a copy is sent there too.
   ============================================================== */

// Tells the form which page to show after it is sent (the thank you page).
function setThankYouPage(form) {
    const nextField = form.querySelector('[name=_next]');

    if (nextField && /^https?:/.test(location.href)) {
        nextField.value = new URL(THANK_YOU_PAGE, location.href).href;
    }
}

// If the web address ends in ?property=Name, picks that property in the dropdown.
// This is how the "Apply for this property" button fills in the property for you.
function preselectProperty(form) {
    const wantedProperty = new URLSearchParams(location.search).get('property');
    const propertyField = form.querySelector('[name=Property]');

    // Only dropdowns have options (the hidden field on the viewing form does not).
    if (wantedProperty && propertyField && propertyField.options) {
        Array.from(propertyField.options).forEach(function (option) {
            if (option.value === wantedProperty) {
                propertyField.value = wantedProperty;
            }
        });
    }
}

// Writes the date and time into the hidden "stamp" field so it appears in the email.
function addTimeStamp(form) {
    const stampField = form.querySelector('.stamp');

    if (stampField) {
        stampField.value = new Date().toISOString();
    }
}

// Sends a copy of the form to Make.com (only if a webhook link is set).
function sendToMake(form) {
    if (!MAKE_WEBHOOK_URL) {
        return;
    }

    try {
        fetch(MAKE_WEBHOOK_URL, {
            method: 'POST',
            keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
    } catch (error) {
        // If Make is down the visitor's email still goes through.
    }
}

// Runs when someone presses the submit button on a form.
function handleFormSubmit(form, event) {
    // Safety check: stops the form if the email address was never filled in.
    if (form.action.includes(EMAIL_PLACEHOLDER)) {
        event.preventDefault();
        alert('Set your receiving email first: replace ' + EMAIL_PLACEHOLDER + ' in this page.');
        return;
    }

    addTimeStamp(form);
    sendToMake(form);
}

// Prepares every form on the page.
document.querySelectorAll('form[data-mail]').forEach(function (form) {
    setThankYouPage(form);
    preselectProperty(form);

    form.addEventListener('submit', function (event) {
        handleFormSubmit(form, event);
    });
});


/* ==============================================================
   6. LOADING SCREEN AND LOADING SHIMMER
   - Home page: a grey "skeleton" of the page shows while it loads,
     then fades away (like most modern apps).
   - Photo boxes shimmer until their picture has loaded.
   ============================================================== */

const loadingScreen = document.getElementById('skel');
const loadingStart = performance.now();

// Fades the loading screen away and then removes it.
function hideLoadingScreen() {
    if (!loadingScreen || loadingScreen.classList.contains('out')) {
        return;
    }

    loadingScreen.classList.add('out');

    setTimeout(function () {
        rootElement.classList.remove('is-loading');
    }, 500);
}

if (loadingScreen) {
    window.addEventListener('load', function () {
        const waited = performance.now() - loadingStart;
        setTimeout(hideLoadingScreen, Math.max(0, LOADING_MIN_MS - waited));
    });

    // Safety net so a slow connection never traps the visitor on the loading screen.
    setTimeout(hideLoadingScreen, LOADING_MAX_MS);
}

// Makes each photo box shimmer until its picture is ready.
document.querySelectorAll('.ph img').forEach(function (image) {
    const box = image.parentElement;

    if (image.complete) {
        return;
    }

    box.classList.add('sk');

    function done() {
        box.classList.remove('sk');
    }

    image.addEventListener('load', done);
    image.addEventListener('error', done);
});


/* ==============================================================
   7. PHOTO VIEWER (PROPERTY PAGES)
   Tapping a photo in the gallery opens it large. Previous / next
   buttons, the keyboard arrows or a swipe go through the photos
   one by one. Escape, the X button or tapping the dark area closes it.
   ============================================================== */

const galleryBoxes = Array.from(document.querySelectorAll('.gal .ph'));

if (galleryBoxes.length && galleryBoxes.some(function (box) { return box.querySelector('img'); })) {
    // Only boxes that still have a picture count (missing pictures are removed by the page).
    const pictureBoxes = galleryBoxes.filter(function (box) {
        return box.querySelector('img');
    });

    const photos = pictureBoxes
        .map(function (box) {
            return box.querySelector('img');
        })
        .map(function (image) {
            return { src: image.getAttribute('src'), alt: image.alt };
        });

    const total = photos.length;
    let current = 0;
    let lastFocused = null;
    let touchStartX = 0;

    // Build the viewer once.
    const viewer = document.createElement('div');
    viewer.className = 'lb';
    viewer.setAttribute('role', 'dialog');
    viewer.setAttribute('aria-modal', 'true');
    viewer.setAttribute('aria-label', 'Photo viewer');
    viewer.innerHTML = ''
        + '<button class="lb-close" type="button" aria-label="Close"><i class="fas fa-xmark"></i></button>'
        + '<button class="lb-prev" type="button" aria-label="Previous photo"><i class="fas fa-chevron-left"></i></button>'
        + '<figure><img alt=""><figcaption></figcaption></figure>'
        + '<button class="lb-next" type="button" aria-label="Next photo"><i class="fas fa-chevron-right"></i></button>';
    document.body.appendChild(viewer);

    const viewerImage = viewer.querySelector('img');
    const viewerCaption = viewer.querySelector('figcaption');

    // Shows photo number n (wraps around at both ends).
    function showPhoto(n) {
        current = (n + total) % total;
        viewerImage.classList.add('fade');

        const next = new Image();
        next.onload = function () {
            viewerImage.src = photos[current].src;
            viewerImage.alt = photos[current].alt;
            viewerImage.classList.remove('fade');
        };
        next.onerror = function () {
            viewerImage.removeAttribute('src');
            viewerImage.classList.remove('fade');
        };
        next.src = photos[current].src;

        viewerCaption.textContent = (current + 1) + ' / ' + total;

        // Quietly load the neighbours so the next tap is instant.
        [current - 1, current + 1].forEach(function (i) {
            new Image().src = photos[(i + total) % total].src;
        });
    }

    function openViewer(n) {
        lastFocused = document.activeElement;
        viewer.classList.add('open');
        document.body.style.overflow = 'hidden';
        showPhoto(n);
        viewer.querySelector('.lb-close').focus();
    }

    function closeViewer() {
        viewer.classList.remove('open');
        document.body.style.overflow = '';

        if (lastFocused) {
            lastFocused.focus();
        }
    }

    // Make every gallery photo tappable and keyboard friendly.
    pictureBoxes.forEach(function (box, index) {
        box.setAttribute('role', 'button');
        box.setAttribute('tabindex', '0');
        box.setAttribute('aria-label', 'Open photo ' + (index + 1) + ' of ' + total);

        box.addEventListener('click', function () {
            openViewer(index);
        });

        box.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openViewer(index);
            }
        });
    });

    // "+N photos" label on the last visible tile, and a "View all photos" button.
    if (total > 5) {
        const lastTile = pictureBoxes[4];
        const label = document.createElement('span');
        label.className = 'more';
        label.textContent = '+' + (total - 5) + ' photos';
        lastTile.appendChild(label);
    }

    if (total > 1) {
        const allButton = document.createElement('button');
        allButton.type = 'button';
        allButton.className = 'btn sm outline gal-all';
        allButton.innerHTML = '<i class="fas fa-images"></i> View all ' + total + ' photos';
        allButton.addEventListener('click', function () {
            openViewer(0);
        });
        pictureBoxes[0].parentElement.insertAdjacentElement('afterend', allButton);
    }

    viewer.querySelector('.lb-prev').addEventListener('click', function () {
        showPhoto(current - 1);
    });

    viewer.querySelector('.lb-next').addEventListener('click', function () {
        showPhoto(current + 1);
    });

    viewer.querySelector('.lb-close').addEventListener('click', closeViewer);

    // Tapping the dark area (not the photo or buttons) closes the viewer.
    viewer.addEventListener('click', function (event) {
        if (event.target === viewer || event.target.tagName === 'FIGURE') {
            closeViewer();
        }
    });

    document.addEventListener('keydown', function (event) {
        if (!viewer.classList.contains('open')) {
            return;
        }

        if (event.key === 'Escape') {
            closeViewer();
        } else if (event.key === 'ArrowLeft') {
            showPhoto(current - 1);
        } else if (event.key === 'ArrowRight') {
            showPhoto(current + 1);
        }
    });

    // Swipe left / right on a phone.
    viewer.addEventListener('touchstart', function (event) {
        touchStartX = event.changedTouches[0].clientX;
    }, { passive: true });

    viewer.addEventListener('touchend', function (event) {
        const distance = event.changedTouches[0].clientX - touchStartX;

        if (Math.abs(distance) > 50) {
            showPhoto(distance > 0 ? current - 1 : current + 1);
        }
    }, { passive: true });
}
