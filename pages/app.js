const BB_ID    = 1396;
const BASE_URL = 'https://api.themoviedb.org/3';
const IMG_URL  = 'https://image.tmdb.org/t/p/w500';

var apiKey = "4fe15568b979ea5f1afe88ff2dfd89e1";

function obtenerImg(path) {
    return path ? IMG_URL + path : 'https://placehold.co/100x100?text=Sin+foto';
}

function obtenerAnio(fecha) {
    return fecha ? fecha.substring(0, 4) : '—';
}

function llamarAPI(endpoint, params = {}) {
    params.api_key  = apiKey;
    params.language = 'es-ES';

    const query = new URLSearchParams(params).toString();
    const url   = BASE_URL + endpoint + '?' + query;

    return fetch(url, { headers: { 'Accept': 'application/json' } })
        .then(function(res) {
            if (!res.ok) {
                return res.json().then(function(d) {
                    return { __error: d.status_message || 'Error HTTP ' + res.status };
                });
            }
            return res.json();
        })
        .catch(function(err) {
            return { __error: 'Error de conexion: ' + err.message };
        });
}

function chequearError(data, area) {
    if (data.__error) {
        area.innerHTML = "<div class='error'>❌ Error: " + data.__error + "</div>";
        return true;
    }
    return false;
}

// info
function cargarInfo(area) {
    llamarAPI('/tv/' + BB_ID).then(function(serie) {
        if (chequearError(serie, area)) return;

        var generos   = (serie.genres     || []).map(function(g) { return g.name; }).join(', ');
        var creadores = (serie.created_by || []).map(function(c) { return c.name; }).join(', ');
        var paises    = (serie.origin_country || []).join(', ');

        area.innerHTML = `
<h2>📺 Informacion General</h2>
<div class="clearfix">

    <img class="poster-serie" src="${IMG_URL + (serie.poster_path || '')}" alt="Poster">

    <table class="tabla-info">
        <tr><td>Nombre</td><td>${serie.name || ''}</td></tr>
        <tr><td>Slogan</td><td>${serie.tagline || 'Sin slogan'}</td></tr>
        <tr><td>Temporadas</td><td>${serie.number_of_seasons || 0}</td></tr>
        <tr><td>Episodios totales</td><td>${serie.number_of_episodes || 0}</td></tr>
        <tr><td>Fecha de estreno</td><td>${serie.first_air_date || '—'}</td></tr>
        <tr><td>Fecha de fin</td><td>${serie.last_air_date || '—'}</td></tr>
        <tr><td>Estado</td><td>${serie.status || '—'}</td></tr>
        <tr><td>Puntuacion</td><td>⭐ ${(serie.vote_average || 0).toFixed(1)} / 10 (${(serie.vote_count || 0).toLocaleString()} votos)</td></tr>
        <tr><td>Popularidad</td><td>${Math.round(serie.popularity || 0)}</td></tr>
        <tr><td>Pais de origen</td><td>${paises}</td></tr>
        <tr><td>Generos</td><td>${generos}</td></tr>
        <tr><td>Creada por</td><td>${creadores || '—'}</td></tr>
    </table>

    <h3>Sinopsis</h3>
    <p style="font-size:14px;line-height:1.6;color:#555">
        ${serie.overview || 'Sin descripcion.'}
    </p>

</div>`;
    });
}

// reparto
function cargarReparto(area) {
    llamarAPI('/tv/' + BB_ID + '/credits').then(function(data) {
        if (chequearError(data, area)) return;

        // Primeros 18 actores
        var actores = (data.cast || []).slice(0, 18);

        // Solo Executive Producer y Creator del crew
        var crew = (data.crew || []).filter(function(c) {
            return c.job === 'Executive Producer' || c.job === 'Creator';
        }).slice(0, 6);

        var htmlActores = actores.map(function(a) {
            return `
    <div class="card-actor">
        <img src="${obtenerImg(a.profile_path)}" alt="${a.name}">
        <div class="nombre">${a.name}</div>
        <div class="personaje">${a.character || '—'}</div>
    </div>`;
        }).join('');

        var htmlCrew = crew.length ? `
<h3>Equipo Creativo</h3>
<div class="grid-actores">
    ${crew.map(function(c) {
        return `
    <div class="card-actor">
        <img src="${obtenerImg(c.profile_path)}" alt="${c.name}">
        <div class="nombre">${c.name}</div>
        <div class="personaje">${c.job}</div>
    </div>`;
    }).join('')}
</div>` : '';

        area.innerHTML = `
<h2>🎭 Reparto Principal</h2>
<div class="grid-actores">
    ${htmlActores}
</div>
${htmlCrew}`;
    });
}

// temporadas
function cargarTemporadas(area) {
    llamarAPI('/tv/' + BB_ID).then(function(serie) {
        if (chequearError(serie, area)) return;

        var total = serie.number_of_seasons || 5;

        var botones = '';
        for (var i = 1; i <= total; i++) {
            botones += `<button class="btn-temporada ${i === 1 ? 'activo' : ''}" id="tbtn-${i}"
        onclick="cargarTemporada(${i}, ${total})">
        Temporada ${i}
    </button>`;
        }

        area.innerHTML = `
<h2>📂 Temporadas y Episodios</h2>

<!-- Botones de temporada — onclick llama a cargarTemporada() en index.html -->
<div class="contenedor-temporadas" id="botones-temporada">
    ${botones}
</div>

<!-- Los episodios de la temporada seleccionada se cargan aquí -->
<div id="lista-episodios">
    <div class="loading">⏳ Cargando episodios...</div>
</div>`;

        cargarTemporada(1, total);
    });
}

// episodios
function cargarTemporada(num, total) {
    // Marcar botón activo
    for (var i = 1; i <= total; i++) {
        var b = document.getElementById('tbtn-' + i);
        if (b) b.classList.remove('activo');
    }
    var activo = document.getElementById('tbtn-' + num);
    if (activo) activo.classList.add('activo');

    var listaEl = document.getElementById('lista-episodios');
    listaEl.innerHTML = "<div class='loading'>⏳ Cargando episodios...</div>";

    llamarAPI('/tv/' + BB_ID + '/season/' + num).then(function(temporada) {
        if (chequearError(temporada, listaEl)) return;

        var episodios = temporada.episodes || [];

        var htmlEps = episodios.map(function(ep) {
            var img = ep.still_path
                ? `<img src="${IMG_URL + ep.still_path}" alt="Ep ${ep.episode_number}">`
                : '';
            return `
<div class="card-episodio">

    ${img}

    <div class="info-ep">
        <div class="titulo">
            Ep ${ep.episode_number}: ${ep.name}
        </div>
        <div class="meta">
            📅 ${ep.air_date || '—'}
            &nbsp;|&nbsp;
            ⭐ ${ep.vote_average ? ep.vote_average.toFixed(1) : '—'}
        </div>
        <div class="descripcion">
            ${ep.overview || 'Sin descripcion.'}
        </div>
    </div>

</div>`;
        }).join('');

        listaEl.innerHTML = `<h3>Temporada ${num} — ${episodios.length} episodios</h3>` + htmlEps;
    });
}

// personas
function cargarPersonas(area) {
    area.innerHTML = `
<h2>🔍 Buscar Personajes de la serie</h2>

<!-- Input de búsqueda — buscarPersona() está en index.html -->
<div class="buscador">
    <input type="text" id="input-persona" placeholder="Ej: Bryan Cranston, Aaron Paul..."
        onkeydown="if(event.key=='Enter') buscarPersona()">
    <button onclick="buscarPersona()">Buscar</button>
</div>

<!-- Sugerencias rápidas — buscarNombre() está en index.html -->
<div class="sugerencias">
    Sugerencias rápidas:
    <a href="#" onclick="buscarNombre('Bryan Cranston')">Bryan Cranston</a> |
    <a href="#" onclick="buscarNombre('Aaron Paul')">Aaron Paul</a> |
    <a href="#" onclick="buscarNombre('Anna Gunn')">Anna Gunn</a> |
    <a href="#" onclick="buscarNombre('Bob Odenkirk')">Bob Odenkirk</a>
</div>

<!-- Los resultados de búsqueda o el detalle se muestran aquí -->
<div id="resultado-persona"></div>`;
}

// buscar_persona
function buscarPersona() {
    var q = document.getElementById('input-persona').value.trim();
    if (q === '') { alert('Escribe un nombre para buscar'); return; }

    var area = document.getElementById('resultado-persona');
    area.innerHTML = "<div class='loading'>⏳ Buscando...</div>";

    llamarAPI('/search/person', { query: q }).then(function(data) {
        if (chequearError(data, area)) return;

        var personas = (data.results || []).slice(0, 8);

        if (personas.length === 0) {
            area.innerHTML = `<p style='color:#888'>No se encontraron resultados para <b>${q}</b></p>`;
            return;
        }

        var cards = personas.map(function(p) {
            return `
    <!-- onclick llama a verPersona(id) en index.html -->
    <div class="card-persona" onclick="verPersona(${p.id})">
        <img src="${obtenerImg(p.profile_path)}" alt="${p.name}">
        <div class="nombre">${p.name}</div>
        <div class="rol">${p.known_for_department || 'Artista'}</div>
    </div>`;
        }).join('');

        area.innerHTML = `<h3>Resultados para: ${q}</h3><div class="grid-personas">${cards}</div>`;
    });
}

// Atajo para poner nombre en el input y buscar
function buscarNombre(nombre) {
    document.getElementById('input-persona').value = nombre;
    buscarPersona();
}

// detalle_persona
function verPersona(id) {
    var area = document.getElementById('resultado-persona');
    area.innerHTML = "<div class='loading'>⏳ Cargando informacion...</div>";

    llamarAPI('/person/' + id).then(function(p) {
        if (chequearError(p, area)) return;

        area.innerHTML = `
<!-- Botón volver — llama a volverPersonas() en index.html
     que simplemente vuelve a llamar mostrar('personas') -->
<button class="btn-volver" onclick="volverPersonas()">← Volver a buscar</button>

<div class="detalle-persona">
    <img src="${obtenerImg(p.profile_path)}" alt="${p.name}">

    <div class="info">
        <table class="tabla-info">
            <tr><td>Nombre</td><td>${p.name}</td></tr>
            <tr><td>Conocido por</td><td>${p.known_for_department || '—'}</td></tr>
            <tr><td>Fecha de nacimiento</td><td>${p.birthday || '—'}</td></tr>
            <tr><td>Lugar de nacimiento</td><td>${p.place_of_birth || '—'}</td></tr>
            <tr><td>Popularidad</td><td>${Math.round(p.popularity || 0)}</td></tr>
        </table>

        <h3>Biografia</h3>
        <p style="font-size:13px;line-height:1.6;color:#555">
            ${p.biography || 'No hay biografia disponible.'}
        </p>
    </div>
</div>`;
    });
}

// Volver al buscador desde el detalle de persona
function volverPersonas() {
    mostrar('personas');
}

// videos
function cargarVideos(area) {
    llamarAPI('/tv/' + BB_ID + '/videos', { language: 'en-US' }).then(function(data) {
        if (chequearError(data, area)) return;

        // Solo videos de YouTube
        var videos = (data.results || []).filter(function(v) {
            return v.site === 'YouTube';
        }).slice(0, 9);

        if (videos.length === 0) {
            area.innerHTML = `<h2>▶️ Trailer</h2><p style="color:#888">No se encontraron videos disponibles.</p>`;
            return;
        }

        var cards = videos.map(function(v) {
            var fecha = v.published_at ? v.published_at.substring(0, 10) : '—';
            return `
    <div class="card-video">
        <!-- Thumbnail usando el key del video de YouTube -->
        <img src="https://img.youtube.com/vi/${v.key}/mqdefault.jpg" alt="${v.name}">
        <div class="info-video">
            <p><b>${v.name}</b></p>
            <p class="tipo">${v.type} · ${fecha}</p>
        </div>
        <a href="https://www.youtube.com/watch?v=${v.key}" target="_blank">
            ▶ Ver en YouTube
        </a>
    </div>`;
        }).join('');

        area.innerHTML = `<h2>▶️ Trailer</h2><div class="grid-videos">${cards}</div>`;
    });
}

// descubrir
function buscarGenero(id, nombre) {
    var area = document.getElementById('resultado-genero');
    area.innerHTML = "<div class='loading'>⏳ Buscando series de " + nombre + "...</div>";

    llamarAPI('/discover/tv', { with_genres: id, sort_by: 'popularity.desc' }).then(function(data) {
        if (chequearError(data, area)) return;

        var series = (data.results || []).slice(0, 12);

        var cards = series.map(function(s) {
            var rating = s.vote_average ? s.vote_average.toFixed(1) : '—';
            return `
    <div class="card-serie">
        <img src="${obtenerImg(s.poster_path)}" alt="${s.name}">
        <div class="nombre">${s.name}</div>
        <div class="meta">${obtenerAnio(s.first_air_date)}</div>
        <div class="rating">★ ${rating}</div>
    </div>`;
        }).join('');

        area.innerHTML = `<h3>Series de genero: ${nombre}</h3><div class="grid-series">${cards}</div>`;
        area.scrollIntoView({ behavior: 'smooth' });
    });
}

// validar.php — valida la API key llamando a TMDB
function validarAPIKey() {
    return llamarAPI('/tv/' + BB_ID).then(function(data) {
        return !data.__error;
    });
}

// mostrar(seccion)
// Marca el botón activo en el menú y
// llama a la función JS correspondiente para cargar
// el contenido en #area-contenido
function mostrar(seccion) {
    // Quitar clase activo de todos los botones
    var botones = document.querySelectorAll('#menu button');
    for (var i = 0; i < botones.length; i++) {
        botones[i].classList.remove('activo');
    }
    document.getElementById('btn-' + seccion).classList.add('activo');

    var area = document.getElementById('area-contenido');

    // Mostrar spinner mientras carga
    area.innerHTML = "<div class='loading'>⏳ Cargando informacion, espera un momento...</div>";

    // Llamar a la función JS de esa sección
    // El JS llama directamente a TMDB y genera el HTML
    if      (seccion === 'info')       cargarInfo(area);
    else if (seccion === 'reparto')    cargarReparto(area);
    else if (seccion === 'temporadas') cargarTemporadas(area);
    else if (seccion === 'personas')   cargarPersonas(area);
    else if (seccion === 'videos')     cargarVideos(area);
}

// Iniciar la app directamente al cargar la página
window.addEventListener('load', function() {
    mostrar('info');
});
