
    /* ================= CONFIGURACIÓN CENTRAL ================= */
    const CONFIG = {
      
      MINIMO_MAYORISTA: 12,
      DESCUENTO_MAYORISTA: 0.20,     // 20%
      DESCUENTO_TRANSFERENCIA: 0.05, // 5% extra acumulable
      WHATSAPP: "59899518768"        // Cambiar por tu número real con código de país (sin + ni espacios)
    };
    const URL_CATALOGO="https://docs.google.com/spreadsheets/d/e/2PACX-1vRBtIdnKvnB9563Hyu2bg-VeAdrlIB8gd47yoJRXNLoISEhfzEaCQ_zu9ixfDdOBIZLCtai6oo3dU9g/pub?output=csv"
    const SURTIDO = {
      nombre: "Surtido",
      bg: "conic-gradient(#1E293B 0deg 90deg, #9ed949 90deg 180deg, #e0660c 180deg 270deg, #2563EB 270deg 360deg)"
    };

      // Mapa de colores conocidos  estandar(usar en caso de no cargar los colores o no tener colores)
  const PALETA_COLORES = {
    "negro": "#1E293B",
    "verde": "#305120",
    "verde lima": "#9ed949",
    "naranja": "#e0660c",
    "azul": "#1D4ED8",
    "blanco": "#F8FAFC",
    "gris": "#64748B",
    "rosa": "#F472B6",
    "morado": "#8B5CF6",
    "amarillo": "#FBBF24",
    "rojo": "#EF4444",
    "decorado": "#F472B6",
    "acero": "#94A3B8",
    "surtido": SURTIDO.bg
  };


  function parseColoresCSV(rawColores) {
    if (!rawColores || !rawColores.trim()) return [];

    return rawColores
        .split(",")
        .map(c => c.trim())
        .filter(Boolean)
        .map(nombre => {
            const key = nombre.toLowerCase();

            if (key === "surtido") {
                return {
                    nombre: "Surtido",
                    bg: SURTIDO.bg
                };
            }

            return {
                nombre,
                bg: PALETA_COLORES[key] || "#64748B"
            };
        });
}

  function isActivo(val) {
      const norm = String(val || "").trim().toUpperCase();
      return norm === "VERDADERO" || norm === "TRUE" || norm === "SI" || norm === "1";
  }

    
    function adaptarProductos(filas) {

        return filas
            .filter(fila => fila && isActivo(fila.activo))
            .map(fila => {

                const sku = String(fila.sku || "").trim();
                const nombre = String(fila.nombre || "").trim();

                // No cargar productos sin identificador o nombre
                if (!sku || !nombre) {
                    console.warn("Producto omitido: falta SKU o nombre.", fila);
                    return null;
                }

                return {
                    id: sku,
                    sku: sku,

                    cat: String(fila.categoria || "").trim(),
                    nombre: nombre,
                    spec: String(fila.spec || "").trim(),
                    desc: String(fila.descripcion || "").trim(),

                    img: String(fila.foto || "").trim(),

                    colores: parseColoresCSV(fila.colores),

                    precio: Number(String(fila.precio || "0").replace(",", ".")),

                    descuento: Number(String(fila.descuento || "0").replace(",", ".")) || 0
                };

            })
            .filter(producto => producto !== null);
    }




  
function calcularPrecioProducto(producto) {
    // Precio original del producto
    const precioOriginal = Number(producto.precio) || 0;

    // Porcentaje de descuento individual
    const descuento = Number(producto.descuento) || 0;

    // Evitamos descuentos negativos o superiores al 100%
    const descuentoValido = Math.min(100, Math.max(0, descuento));

    // Calculamos el precio final con descuento
    const precioFinal = precioOriginal * (1 - descuentoValido / 100);

    return {
        precioOriginal,
        descuento: descuentoValido,
        precioFinal: Math.round(precioFinal)
    };
}


   // funcion para parsear csv a texto desde una url de google sheet 
  
function parseCSV(csvText) {
    const rows = [];

    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < csvText.length; i++) {
        const char = csvText[i];
        const nextChar = csvText[i + 1];

        // 1. Procesar comillas
        if (char === '"') {

            // Comilla doble escapada: ""
            if (inQuotes && nextChar === '"') {
                field += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }

        }

        // 2. Separador de columnas
        else if (char === "," && !inQuotes) {
            row.push(field);
            field = "";
        }

        // 3. Separador de filas
        else if ((char === "\n" || char === "\r") && !inQuotes) {
            row.push(field);
            rows.push(row);

            row = [];
            field = "";

            // Evitar procesar dos veces CRLF
            if (char === "\r" && nextChar === "\n") {
                i++;
            }
        }

        // 4. Cualquier otro carácter
        else {
            field += char;
        }
    }

    // Comprobar si quedaron comillas sin cerrar
    if (inQuotes) {
        throw new Error("El CSV contiene comillas sin cerrar");
    }

    // Guardar el último campo y la última fila
    if (field !== "" || row.length > 0) {
        row.push(field);
        rows.push(row);
    }

    // Eliminar filas completamente vacías
    const validRows = rows.filter(r =>
        r.some(value => value.trim() !== "")
    );

    if (validRows.length < 2) {
        throw new Error("El CSV no contiene productos");
    }

    // Primera fila: nombres de las columnas
    const headers = validRows.shift().map((header, index) => {
        let value = header.trim();

        // Eliminar BOM de la primera columna
        if (index === 0) {
            value = value.replace(/^\uFEFF/, "");
        }

        return value;
    });

    // Comprobar encabezados
    if (headers.some(header => header === "")) {
        throw new Error("Hay encabezados vacíos en el CSV");
    }

    if (new Set(headers).size !== headers.length) {
        throw new Error("Hay encabezados duplicados en el CSV");
    }

    // Convertir las filas en objetos
    return validRows.map(row => {
        const product = {};

        headers.forEach((header, index) => {
            product[header] = (row[index] ?? "").trim();
        });

        return product;
    });
}


async function cargarCSV(url) {
    try {
        const respuesta = await fetch(url);

        if (!respuesta.ok) {
            throw new Error(
                `Error HTTP: ${respuesta.status}`
            );
        }

        const contenidoCSV = await respuesta.text();

        const productos = parseCSV(contenidoCSV);

        console.log("Productos descargados:", productos);

        return productos;

    } catch (error) {
        console.error("Error al cargar el catálogo:", error);
        throw error;  
    }
}
  

    /* ================= CATÁLOGO DE MUESTRA (12 MODELOS) ================= */
    let PRODUCTOS = [
      {
        id: 1, cat: "Termos", nombre: "Termo Acero Clásico 1 Litro", spec: "1 LITRO",
        desc: "Doble pared de acero inoxidable con tapón cebador. Colores disponibles para elegir o surtido.", img: "",
        colores: [
          { nombre: "Negro", bg: "#1E293B" },
          { nombre: "Verde", bg: "#305120" },
          { nombre: "Azul", bg: "#1D4ED8" },
          { nombre: "Blanco", bg: "#F8FAFC" },
          SURTIDO
        ]
      },
      {
        id: 2, cat: "Termos", nombre: "Termo Bala Acero 500 ml", spec: "500 ML",
        desc: "Compacto para mochila o oficina. Tapa a rosca que sirve de vaso.", img: "",
        colores: [
          { nombre: "Acero", bg: "#94A3B8" },
          { nombre: "Negro", bg: "#1E293B" },
          { nombre: "Rojo", bg: "#DC2626" },
          SURTIDO
        ]
      },
      {
        id: 3, cat: "Termos", nombre: "Termo Manija Plegable 1.2 L", spec: "1.2 LITROS",
        desc: "Cuerpo resistente con pico vertedor para mate.", img: "",
        colores: [
          { nombre: "Verde Militar", bg: "#3F6212" },
          { nombre: "Negro", bg: "#1E293B" },
          { nombre: "Bordo", bg: "#881337" },
          SURTIDO
        ]
      },
      {
        id: 4, cat: "Termos", nombre: "Termo Plástico Ampolla Vidrio", spec: "1 LITRO",
        desc: "Liviano, excelente retención térmica para uso diario en casa.", img: "",
        colores: [
          { nombre: "Azul", bg: "#2563EB" },
          { nombre: "Rojo", bg: "#EF4444" },
          { nombre: "Verde Lima", bg: "#84CC16" },
          SURTIDO
        ]
      },
      {
        id: 5, cat: "Mates", nombre: "Mate Uruguayo Económico", spec: "CLÁSICO",
        desc: "Formato tradicional de uso diario, fácil de limpiar.", img: "",
        colores: [
          { nombre: "Negro", bg: "#1E293B" },
          { nombre: "Marrón", bg: "#78350F" },
          { nombre: "Bordo", bg: "#881337" },
          SURTIDO
        ]
      },
      {
        id: 6, cat: "Mates", nombre: "Mate Térmico Acero 240 ml", spec: "ACERO",
        desc: "No quema la mano y mantiene la temperatura de la yerba.", img: "",
        colores: [
          { nombre: "Negro", bg: "#1E293B" },
          { nombre: "Blanco", bg: "#F8FAFC" },
          { nombre: "Verde", bg: "#305120" },
          { nombre: "Rosa", bg: "#EC4899" },
          SURTIDO
        ]
      },
      {
        id: 7, cat: "Mates", nombre: "Mate Polímero Antivuelco", spec: "COLORES",
        desc: "Irrompible, ideal para auto, playa o facultad. Incluye bombilla básica.", img: "",
        colores: [
          { nombre: "Naranja", bg: "#e0660c" },
          { nombre: "Verde Lima", bg: "#9ed949" },
          { nombre: "Negro", bg: "#1E293B" },
          { nombre: "Celeste", bg: "#38BDF8" },
          SURTIDO
        ]
      },
      {
        id: 8, cat: "Botellas", nombre: "Botella Deportiva Acero 750 ml", spec: "750 ML",
        desc: "Conserva agua fría por horas. Tapa hermética con argolla.", img: "",
        colores: [
          { nombre: "Negro", bg: "#1E293B" },
          { nombre: "Azul", bg: "#1D4ED8" },
          { nombre: "Verde", bg: "#16A34A" },
          { nombre: "Rosa", bg: "#F472B6" },
          SURTIDO
        ]
      },
      {
        id: 9, cat: "Botellas", nombre: "Botella Motivacional 1 Litro", spec: "PLÁSTICO",
        desc: "Libre de BPA, con pico rebatible y marcas de hidratación.", img: "",
        colores: [
          { nombre: "Degradé Rosa", bg: "linear-gradient(135deg, #F472B6, #38BDF8)" },
          { nombre: "Negro Humo", bg: "#334155" },
          { nombre: "Verde Agua", bg: "#2DD4BF" },
          SURTIDO
        ]
      },
      {
        id: 10, cat: "Botellas", nombre: "Botella Térmica Kids 500 ml", spec: "500 ML",
        desc: "Diseño liviano con sorbito de silicona y correa.", img: "",
        colores: [
          { nombre: "Celeste", bg: "#38BDF8" },
          { nombre: "Rosa", bg: "#F472B6" },
          { nombre: "Verde Lima", bg: "#9ed949" },
          SURTIDO
        ]
      },
      {
        id: 11, cat: "Calderas", nombre: "Cafetera Moka Italiana 6 Tazas", spec: "ALUMINIO",
        desc: "Clásica cafetera express para hornalla a gas o eléctrica.", img: ""
      },
      {
        id: 12, cat: "Calderas", nombre: "Prensa Francesa Vidrio 600 ml", spec: "600 ML",
        desc: "Jarra de vidrio borosilicato con émbolo de acero inoxidable.", img: ""
      }
    ];

    const state = {
      filter: "Todos",
      cart: {},          // Clave: "id::color" o "id" si no tiene colores
      selectedColor: {}, // Clave: id -> nombre de color activo en la tarjeta/ficha
      payment: "transferencia"
    };

    const $ = (sel) => document.querySelector(sel);
    const fmt = (n) => "$" + Math.round(n).toLocaleString("es-UY");

    function getActiveColor(p) {
      if (!p.colores || p.colores.length === 0) return null;
      if (!state.selectedColor[p.id]) {
        state.selectedColor[p.id] = p.colores[0].nombre;
      }
      return state.selectedColor[p.id];
    }

    function cartKey(prodId, colorName) {
      return colorName ? `${prodId}::${colorName}` : `${prodId}`;
    }

    function getProductVariantSummary(p) {
      if (!p.colores || p.colores.length === 0) return [];
      const list = [];
      for (const c of p.colores) {
        const q = state.cart[cartKey(p.id, c.nombre)] || 0;
        if (q > 0) list.push(`${q} ${c.nombre}`);
      }
      return list;
    }

   function initHeroText() {
        const wholesaleDiscount = Math.round(CONFIG.DESCUENTO_MAYORISTA * 100);
        const transferDiscount = Math.round(CONFIG.DESCUENTO_TRANSFERENCIA * 100);

        const heroWholesale = $("#heroWholesale");
        const heroWholesaleDesc = $("#heroWholesaleDesc");
        const heroTransfer = $("#heroTransfer");

        if (heroWholesale) {
            heroWholesale.textContent = `${wholesaleDiscount}% OFF`;
        }

        if (heroWholesaleDesc) {
            heroWholesaleDesc.textContent =
                `Llevando ${CONFIG.MINIMO_MAYORISTA} o más unidades surtidas.`;
        }

        if (heroTransfer) {
            heroTransfer.textContent = `+${transferDiscount}% OFF EXTRA`;
        }
    }

    function renderCatalog() {
      const grid = $("#catalogGrid");

      const items = state.filter === "Todos"
        ? PRODUCTOS
        : PRODUCTOS.filter(p => p.cat === state.filter);

      grid.innerHTML = items.map(p => {

        const precios = calcularPrecioProducto(p);

        const precioOriginal = precios.precioOriginal;
        const descuento = precios.descuento;
        const precioFinal = precios.precioFinal;

        const wholesaleUnit = precioFinal * (1 - CONFIG.DESCUENTO_MAYORISTA);

        const activeColor = getActiveColor(p);
        const colorObj = activeColor ? p.colores.find(c => c.nombre === activeColor) : null;
        const currentQty = state.cart[cartKey(p.id, activeColor)] || 0;
        const variantSummary = getProductVariantSummary(p);

        const media = `
          <img
              src="${p.img || 'img/logo_un_sapito.svg'}"
              alt="${p.nombre}"
              loading="lazy"
              onerror="this.onerror=null; this.src='img/logo_un_sapito.svg'; this.classList.add('logo-fallback');"
          />
      `;

        const colorBlock = (p.colores && p.colores.length > 0)
          ? `
            <div class="color-block">
              <div class="color-label">Color: <strong>${activeColor}</strong></div>
              <div class="color-swatches">
                ${p.colores.map(c => {
                  const cQty = state.cart[cartKey(p.id, c.nombre)] || 0;
                  const isActive = c.nombre === activeColor ? "active" : "";
                  return `
                    <button
                      type="button"
                      class="swatch-btn ${isActive}"
                      style="background:${c.bg};"
                      title="${c.nombre}"
                      aria-label="Color ${c.nombre}"
                      data-select-color="${p.id}"
                      data-color="${c.nombre}"
                    >
                      ${cQty > 0 ? `<span class="swatch-badge">${cQty}</span>` : ""}
                    </button>
                  `;
                }).join("")}
              </div>
              ${variantSummary.length > 0 ? `<div class="in-cart-hint">En tu pedido: ${variantSummary.join(" · ")}</div>` : ""}
            </div>
          `
          : "";

        return `
          <article class="product-card reveal visible">
            <div class="product-media" data-detail="${p.id}">
              ${media}
              <span class="tag-spec">${p.spec}</span>
              ${descuento > 0 ? 
              `<span class="tag-offer">OFERTA ${descuento}%</span>` : ""}
              
            </div>
            <div class="product-body">
              <div class="product-cat">${p.cat}</div>
              <h3 class="product-name" data-detail="${p.id}">${p.nombre}</h3>
              <div class="price-box">
                    ${descuento > 0
                        ? `<div class="price-original">${fmt(precioOriginal)}</div>`
                        : ""}
                    <div class="price-main">${fmt(precioFinal)}</div>
                    <div class="price-wholesale">
                        Mayorista (${CONFIG.MINIMO_MAYORISTA}+): ${fmt(wholesaleUnit)}
                    </div>
                </div>
              ${colorBlock}
              <div class="qty-row">
                <button class="btn-detail" data-detail="${p.id}">Ver ficha</button>
                <div class="qty-ctrl">
                  <button class="qty-btn" data-sub="${p.id}" aria-label="Quitar uno">-</button>
                  <span class="qty-val">${currentQty}</span>
                  <button class="qty-btn" data-add="${p.id}" aria-label="Sumar uno">+</button>
                </div>
              </div>
            </div>
          </article>
        `;
      }).join("");
    }

    
  function calcTotals() {
      let units = 0;
      let subtotal = 0;
      const lines = [];

      for (const p of PRODUCTOS) {
          const precios = calcularPrecioProducto(p);
          const precioFinal = precios.precioFinal;

          if (p.colores && p.colores.length > 0) {
              for (const c of p.colores) {
                  const qty = state.cart[cartKey(p.id, c.nombre)] || 0;

                  if (qty > 0) {
                      const lineTotal = qty * precioFinal;

                      units += qty;
                      subtotal += lineTotal;

                      lines.push({
                          ...p,
                          color: c.nombre,
                          qty,
                          precioUnitario: precioFinal,
                          lineTotal
                      });
                  }
              }
          } else {
              const qty = state.cart[cartKey(p.id, null)] || 0;

              if (qty > 0) {
                  const lineTotal = qty * precioFinal;

                  units += qty;
                  subtotal += lineTotal;

                  lines.push({
                      ...p,
                      color: null,
                      qty,
                      precioUnitario: precioFinal,
                      lineTotal
                  });
              }
          }
      }

      const isWholesale = units >= CONFIG.MINIMO_MAYORISTA;

      const wholesaleDisc = isWholesale
          ? subtotal * CONFIG.DESCUENTO_MAYORISTA
          : 0;

      const afterWholesale = subtotal - wholesaleDisc;

      const transferDisc = state.payment === "transferencia"
          ? afterWholesale * CONFIG.DESCUENTO_TRANSFERENCIA
          : 0;

      const total = afterWholesale - transferDisc;

      return {
          units,
          lines,
          subtotal,
          isWholesale,
          wholesaleDisc,
          transferDisc,
          total
      };
  }


    function updateCartBar() {
      const t = calcTotals();
      $("#barCount").textContent = `${t.units} ${t.units === 1 ? "unidad" : "unidades"}`;
      $("#barTotal").textContent = fmt(t.total);
      $("#btnOpenSummary").disabled = t.units === 0;
      if (t.units === 0) {
        $("#barProgress").textContent = `Sumá ${CONFIG.MINIMO_MAYORISTA} unidades surtidas para activar ${Math.round(CONFIG.DESCUENTO_MAYORISTA * 100)}% OFF mayorista`;
      } else if (!t.isWholesale) {
        const faltan = CONFIG.MINIMO_MAYORISTA - t.units;
        $("#barProgress").textContent = `Te faltan ${faltan} ${faltan === 1 ? "unidad" : "unidades"} para activar el ${Math.round(CONFIG.DESCUENTO_MAYORISTA * 100)}% OFF mayorista`;
      } else {
        $("#barProgress").textContent = "¡Descuento mayorista activado! Podés sumar 5% OFF extra por transferencia.";
      }
    }

    function openModal(id) {
      $(id).classList.add("open");
    }
      $("#btnOpenWithdrawal").addEventListener("click", () => {
        openModal("#modalWithdrawal");
      });

    function closeAllModals() {
      document.querySelectorAll(".modal-backdrop").forEach(m => m.classList.remove("open"));
    }

    function openProductModal(prodId) {
      const p = PRODUCTOS.find(x => String(x.id) === String(prodId));
      if (!p) return;
    const precios = calcularPrecioProducto(p);
    const precioOriginal = precios.precioOriginal;
    const descuento = precios.descuento;
    const precioFinal = precios.precioFinal;
    const wholesaleUnit = precioFinal * (1 - CONFIG.DESCUENTO_MAYORISTA);
          
      const activeColor = getActiveColor(p);
      const modalColorBlock = (p.colores && p.colores.length > 0)
        ? `
          <div class="color-block" style="margin-bottom:14px;">
            <div class="color-label">Elegí el color: <strong id="mpColorLabel">${activeColor}</strong></div>
            <div class="color-swatches" id="mpSwatches">
              ${p.colores.map(c => {
                const cQty = state.cart[cartKey(p.id, c.nombre)] || 0;
                const isActive = c.nombre === activeColor ? "active" : "";
                return `
                  <button
                    type="button"
                    class="swatch-btn ${isActive}"
                    style="background:${c.bg};"
                    title="${c.nombre}"
                    data-modal-color="${c.nombre}"
                  >
                    ${cQty > 0 ? `<span class="swatch-badge">${cQty}</span>` : ""}
                  </button>
                `;
              }).join("")}
            </div>
          </div>
        `
        : "";

      $("#mpTitle").textContent = p.nombre;
      $("#mpBody").innerHTML = `
        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:10px;">
          <strong>Categoría:</strong> ${p.cat} · <strong>Detalle:</strong> ${p.spec}
        </p>
        <p style="margin-bottom:14px; font-size:0.94rem;">${p.desc}</p>
        ${modalColorBlock}
        <div class="totals-box">
          <div class="totals-row">
              <span>Precio original:</span>
              <strong>${fmt(precioOriginal)}</strong>
          </div>
          ${descuento > 0
              ? `<div class="totals-row discount">
                  <span>Descuento individual (${descuento}%):</span>
                  <strong>-${fmt(precioOriginal - precioFinal)}</strong>
              </div>`
              : ""}
          <div class="totals-row">
              <span>Precio por unidad:</span>
              <strong>${fmt(precioFinal)}</strong>
          </div>
          <div class="totals-row discount">
              <span>Precio mayorista (${CONFIG.MINIMO_MAYORISTA}+ surtidos):</span>
              <strong>${fmt(wholesaleUnit)}</strong>
          </div>
      </div>
        
        <button class="btn-primary-wa full-width" id="btnAddFromModal">
          ${activeColor ? `Sumar 1 unidad (${activeColor})` : "Sumar 1 unidad al pedido"}
        </button>
      `;

      const mpSwatches = $("#mpSwatches");
      if (mpSwatches) {
        mpSwatches.onclick = (e) => {
          const btn = e.target.closest("[data-modal-color]");
          if (!btn) return;
          const chosen = btn.dataset.modalColor;
          state.selectedColor[p.id] = chosen;
          mpSwatches.querySelectorAll(".swatch-btn").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          $("#mpColorLabel").textContent = chosen;
          $("#btnAddFromModal").textContent = `Sumar 1 unidad (${chosen})`;
          renderCatalog();
        };
      }

      $("#btnAddFromModal").onclick = () => {
        const chosenColor = getActiveColor(p);
        const key = cartKey(p.id, chosenColor);
        state.cart[key] = (state.cart[key] || 0) + 1;
        renderCatalog();
        updateCartBar();
        closeAllModals();
      };
      openModal("#modalProduct");
    }

    function renderSummaryModal() {
      const t = calcTotals();
      $("#summaryList").innerHTML = t.lines.map(l => `
        <li>
          <span>
            ${l.qty}x ${l.nombre}
            ${l.color ? `<span class="summary-color-tag">${l.color}</span>` : ""}
          </span>
          <strong>${fmt(l.lineTotal)}</strong>
        </li>
      `).join("");
      let rows = `<div class="totals-row"><span>Subtotal (${t.units} u.):</span><span>${fmt(t.subtotal)}</span></div>`;
      if (t.isWholesale) {
        rows += `<div class="totals-row discount"><span>Descuento mayorista (${Math.round(CONFIG.DESCUENTO_MAYORISTA * 100)}%):</span><span>-${fmt(t.wholesaleDisc)}</span></div>`;
      }
      if (t.transferDisc > 0) {
        rows += `<div class="totals-row discount"><span>Extra transferencia (${Math.round(CONFIG.DESCUENTO_TRANSFERENCIA * 100)}%):</span><span>-${fmt(t.transferDisc)}</span></div>`;
      }
      rows += `<div class="totals-row final"><span>Total a pagar:</span><span>${fmt(t.total)}</span></div>`;
      $("#totalsBox").innerHTML = rows;
    }

    function buildOrderMessage() {
      const t = calcTotals();
      if (t.units === 0) return "";
      const payLabels = {
        transferencia: "Transferencia bancaria (-5% EXTRA)",
        mercadopago: "Mercado Pago / Tarjeta",
        efectivo: "Efectivo al retirar"
      };
      const closingByPay = {
        transferencia: "¿Me confirmás stock de estos modelos y colores y me pasás los datos de cuenta para transferir?",
        mercadopago: "¿Me confirmás stock de estos modelos y colores y me pasás el link de Mercado Pago?",
        efectivo: "¿Me confirmás stock y en qué horario puedo pasar a retirar y abonar en efectivo?"
      };
      const linesText = t.lines
        .map(l => {
          const precios = calcularPrecioProducto(l);
          const detalleColor = l.color ? ` - Color: ${l.color}` : "";

          return [
            `• ${l.qty}x ${l.nombre}| SKU: ${l.id}${detalleColor} (${l.spec})`,
            `  Precio unitario: ${fmt(precios.precioFinal)}`,
            `  Subtotal: ${fmt(l.lineTotal)}`
          ].join("\n");
        })
        .join("\n");
      return [
        "Hola Un Sapito! Armé este pedido en la web:",
        "",
        linesText,
        "",
        `Unidades totales: ${t.units}`,
          `Subtotal: ${fmt(t.subtotal)}`,
          ...(t.isWholesale
              ? [`Descuento mayorista (20%): -${fmt(t.wholesaleDisc)}`]
              : []),
          ...(t.transferDisc > 0
              ? [`Descuento transferencia (5%): -${fmt(t.transferDisc)}`]
              : []),
          `Medio de pago elegido: ${payLabels[state.payment]}`,
          `TOTAL A PAGAR: ${fmt(t.total)}`,
        "",
        closingByPay[state.payment]
      ].join("\n");
    }

    function sendWhatsApp() {
      const msg = buildOrderMessage();
      if (!msg) return;
      const url = `https://wa.me/${CONFIG.WHATSAPP}?text=${encodeURIComponent(msg)}`;
      window.open(url, "_blank");
    }

    async function copyOrderMessage() {
      const msg = buildOrderMessage();
      if (!msg) return;
      const btn = $("#btnCopyOrder");
      try {
        await navigator.clipboard.writeText(msg);
        btn.textContent = "¡Mensaje copiado!";
        setTimeout(() => { btn.textContent = "Copiar mensaje de pedido"; }, 2000);
      } catch {
        alert(msg);
      }
    }

    /* ================= EVENTOS ================= */
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-select-color]")) {
        const btn = e.target.closest("[data-select-color]");
        const id = btn.dataset.selectColor;
        state.selectedColor[id] = btn.dataset.color;
        renderCatalog();
      } else if (e.target.matches("[data-add]")) {
        const id = e.target.dataset.add;
        const p = PRODUCTOS.find(x => String(x.id) ===String(id));
        const key = cartKey(id, getActiveColor(p));
        state.cart[key] = (state.cart[key] || 0) + 1;
        renderCatalog();
        updateCartBar();
      } else if (e.target.matches("[data-sub]")) {
        const id = e.target.dataset.sub;
        const p = PRODUCTOS.find(x => String(x.id) ===String(id));
        const key = cartKey(id, getActiveColor(p));
        if (state.cart[key] > 0) {
          state.cart[key]--;
          renderCatalog();
          updateCartBar();
        }
      } else if (e.target.closest("[data-detail]")) {
        const id = e.target.closest("[data-detail]").dataset.detail;
        openProductModal(id);
      } else if (e.target.closest("[data-open-conditions]") || e.target.id === "btnOpenConditions") {
        openModal("#modalConditions");
      } else if (e.target.id === "btnOpenSummary") {
        renderSummaryModal();
        openModal("#modalSummary");
      } else if (e.target.id === "btnSendWA") {
        sendWhatsApp();
      } else if (e.target.id === "btnCopyOrder") {
        copyOrderMessage();
      } else if (e.target.matches("[data-close]") || e.target.classList.contains("modal-backdrop")) {
        closeAllModals();
      }
    });

    $("#filters").addEventListener("click", (e) => {
      if (!e.target.matches(".filter-btn")) return;
      document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
      e.target.classList.add("active");
      state.filter = e.target.dataset.cat;
      renderCatalog();
    });

    $("#payOptions").addEventListener("click", (e) => {
      const opt = e.target.closest(".pay-option");
      if (!opt) return;
      document.querySelectorAll(".pay-option").forEach(o => o.classList.remove("selected"));
      opt.classList.add("selected");
      opt.querySelector("input").checked = true;
      state.payment = opt.dataset.pay;
      renderSummaryModal();
      updateCartBar();
    });

    /* ================= INTERSECTION OBSERVER ================= */
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });

    document.querySelectorAll(".reveal").forEach(el => observer.observe(el));

    async function iniciarCatalogo() {

          try {
              const filas = await cargarCSV(URL_CATALOGO);

              const productosWeb = adaptarProductos(filas);

              if (productosWeb.length === 0) {
                  throw new Error("No hay productos activos en Google Sheets");
              }

              PRODUCTOS = productosWeb;

              console.log("Catálogo actualizado:", PRODUCTOS);

          } catch (error) {

              console.error("Se utilizará el catálogo de muestra:", error);

          }

          initHeroText();
          renderCatalog();
          updateCartBar();
      }

      iniciarCatalogo();

      const formWithdrawal = $("#formWithdrawal");
    if (formWithdrawal) {
      formWithdrawal.addEventListener("submit", (e) => {
        e.preventDefault();
        const data = new FormData(formWithdrawal);
        const nombre = (data.get("name") || "").trim();
        const factura = (data.get("invoice") || "").trim() || "No especificado";
        const fechaCompra = (data.get("purchaseDate") || "").trim();
        const fechaEntrega = (data.get("deliveryDate") || "").trim() || "No especificada";
        const telefono = (data.get("phone") || "").trim();
        const productos = (data.get("products") || "").trim();
        const comentarios = (data.get("message") || "").trim() || "Sin comentarios adicionales";

        const texto = [
          "Solicitud de Derecho de Arrepentimiento (Ley N.º 17.250 / Ley N.º 20.531):",
          "",
          `• Nombre completo: ${nombre}`,
          `• Factura / comprobante: ${factura}`,
          `• Fecha de compra: ${fechaCompra}`,
          `• Fecha de entrega: ${fechaEntrega}`,
          `• Teléfono de contacto: ${telefono}`,
          `• Productos: ${productos}`,
          `• Comentarios: ${comentarios}`
        ].join("\n");

        window.open(`https://wa.me/${CONFIG.WHATSAPP}?text=${encodeURIComponent(texto)}`, "_blank");
      });
    }


  (() => {
  const year = document.getElementById("footerYear");
  if (year) year.textContent = new Date().getFullYear();

  const modalByName = {
    about: document.getElementById("footerModalAbout"),
    terms: document.getElementById("footerModalTerms"),
    contact: document.getElementById("footerModalContact")
  };

  let previouslyFocused = null;
  let previousBodyOverflow = "";

  function openModal(modal) {
    if (!modal) return;

    previouslyFocused = document.activeElement;
    previousBodyOverflow = document.body.style.overflow;

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    modal.querySelector("[data-footer-close]")?.focus();
  }

  function closeModal(modal) {
    if (!modal) return;

    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = previousBodyOverflow;
    previouslyFocused?.focus();
  }

  document.querySelectorAll("[data-footer-open]").forEach((button) => {
    button.addEventListener("click", () => {
      openModal(modalByName[button.dataset.footerOpen]);
    });
  });

  document.querySelectorAll(".footer-modal").forEach((modal) => {
    modal.querySelectorAll("[data-footer-close]").forEach((button) => {
      button.addEventListener("click", () => closeModal(modal));
    });

    modal.addEventListener("click", (event) => {
      if (event.target === modal) closeModal(modal);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    const openModalElement = document.querySelector(".footer-modal.is-open");
    if (openModalElement) closeModal(openModalElement);
  });
})();




(() => {
  // Año automático
  const year = document.getElementById("footerYear");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  // Referencias a los modales
  const modalByName = {
    about: document.getElementById("footerModalAbout"),
    terms: document.getElementById("footerModalTerms"),
    privacy: document.getElementById("footerModalPrivacy"),
    cookies: document.getElementById("footerModalCookies"),
    contact: document.getElementById("footerModalContact")
  };

  let previouslyFocused = null;
  let previousBodyOverflow = "";

  // Abrir modal
  function openModal(modal) {
    if (!modal) return;

    const alreadyOpen = document.querySelector(".footer-modal.is-open");

    if (alreadyOpen && alreadyOpen !== modal) {
      closeModal(alreadyOpen, false);
    }

    previouslyFocused = document.activeElement;
    previousBodyOverflow = document.body.style.overflow;

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");

    document.body.style.overflow = "hidden";

    modal.querySelector("[data-footer-close]")?.focus();
  }

  // Cerrar modal
  function closeModal(modal, restoreFocus = true) {
    if (!modal) return;

    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");

    document.body.style.overflow = previousBodyOverflow;

    if (restoreFocus) {
      previouslyFocused?.focus();
    }
  }

  // Botones que abren los modales
  document.querySelectorAll("[data-footer-open]").forEach(button => {
    button.addEventListener("click", () => {
      const modal = modalByName[button.dataset.footerOpen];
      openModal(modal);
    });
  });

  // Botones para cerrar y clic fuera del modal
  document.querySelectorAll(".footer-modal").forEach(modal => {

    modal.querySelectorAll("[data-footer-close]").forEach(button => {
      button.addEventListener("click", () => {
        closeModal(modal);
      });
    });

    modal.addEventListener("click", event => {
      if (event.target === modal) {
        closeModal(modal);
      }
    });

  });

  // Enlaces sociales pendientes de configurar
  document.querySelectorAll("[data-demo-social]").forEach(link => {
    link.addEventListener("click", event => {
      event.preventDefault();

      const modal = modalByName.about;
      const note = modal?.querySelector(".footer-demo-note");

      if (note) {
        note.textContent =
          "Enlace de red social de prueba: agregar aquí la URL oficial de la cuenta antes de publicar.";
      }

      openModal(modal);
    });
  });

  // Cerrar con Escape
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;

    const openModalElement = document.querySelector(".footer-modal.is-open");

    if (openModalElement) {
      closeModal(openModalElement);
    }
  });

})();
