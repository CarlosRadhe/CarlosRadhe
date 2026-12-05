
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
            `• ${l.qty}x ${l.nombre} | SKU: ${l.id}${detalleColor} (${l.spec})`,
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
      /* ================= BOTÓN DE ARREPENTIMIENTO → CORREO ================= */
      const ARREPENTIMIENTO = {
        EMAIL: "info@unsapito.com",   // correo que recibe las solicitudes
        WEB3FORMS_KEY: ""             // access key de web3forms.com (vacía = se abre el correo del cliente)
      };

      const formWithdrawal = $("#formWithdrawal");

      if (formWithdrawal) {
        const statusBox = $("#withdrawalStatus");
        const submitBtn = formWithdrawal.querySelector('button[type="submit"]');
        const submitLabel = submitBtn.textContent;

        function showWithdrawalStatus(text, type) {
          statusBox.textContent = text;
          statusBox.className = "withdrawal-status withdrawal-status--" + type;
          statusBox.hidden = false;
          statusBox.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }

        function newWithdrawalCode(date) {
          const pad = n => String(n).padStart(2, "0");
          const stamp = date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate());
          const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
          return `ARR-${stamp}-${rand}`;
        }

        function openMailClient(subject, body) {
          const link = document.createElement("a");
          link.href =
            `mailto:${ARREPENTIMIENTO.EMAIL}` +
            `?subject=${encodeURIComponent(subject)}` +
            `&body=${encodeURIComponent(body)}`;
          document.body.appendChild(link);
          link.click();
          link.remove();
        }

        async function sendWithdrawalByForm(subject, body, nombre, email) {
          const payload = {
            access_key: ARREPENTIMIENTO.WEB3FORMS_KEY,
            subject: subject,
            from_name: "Web Un Sapito",
            name: nombre,
            message: body
          };

          if (email) payload.email = email; // queda como "responder a"

          const res = await fetch("https://api.web3forms.com/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify(payload)
          });

          const json = await res.json().catch(() => ({}));

          if (!res.ok || !json.success) {
            throw new Error(json.message || "HTTP " + res.status);
          }
        }

        formWithdrawal.addEventListener("submit", async (e) => {
          e.preventDefault();

          const data = new FormData(formWithdrawal);

          // Trampa anti-spam: los humanos no ven este campo
          if (data.get("botcheck")) return;

          const field = (name, fallback = "") => (data.get(name) || "").toString().trim() || fallback;

          const ahora = new Date();
          const codigo = newWithdrawalCode(ahora);
          const nombre = field("name");
          const email = field("email");

          const subject = `Solicitud de arrepentimiento ${codigo} - ${nombre}`;

          const body = [
            "SOLICITUD DE ARREPENTIMIENTO (art. 16, Ley N.º 17.250, texto dado por la Ley N.º 20.531)",
            `Código de constancia: ${codigo}`,
            `Fecha y hora de la solicitud: ${ahora.toLocaleString("es-UY", { timeZone: "America/Montevideo" })}`,
            "",
            `Nombre completo: ${nombre}`,
            `Teléfono de contacto: ${field("phone")}`,
            `Correo electrónico: ${field("email", "No indicado")}`,
            `Factura / comprobante: ${field("invoice", "No especificado")}`,
            `Fecha de compra: ${field("purchaseDate")}`,
            `Fecha de entrega: ${field("deliveryDate", "No especificada")}`,
            `Productos: ${field("products")}`,
            `Comentarios: ${field("message", "Sin comentarios adicionales")}`
          ].join("\n");

          submitBtn.disabled = true;
          submitBtn.textContent = "Enviando...";

          try {
            if (!ARREPENTIMIENTO.WEB3FORMS_KEY) {
              throw new Error("Servicio de envío no configurado");
            }

            await sendWithdrawalByForm(subject, body, nombre, email);

            showWithdrawalStatus(
              `Recibimos tu solicitud.\nTu código de constancia es ${codigo}. ` +
              "Guardalo o sacá una captura de pantalla.\n" +
              "Nos vamos a comunicar con vos por los datos de contacto que indicaste.",
              "ok"
            );

            formWithdrawal.reset();

          } catch (error) {
            console.warn("Envío automático no disponible, se usa el correo del cliente:", error);

            showWithdrawalStatus(
              "Se abrirá tu aplicación de correo con el mensaje listo. " +
              `Enviala para dejar constancia (código ${codigo}).\n` +
              `Si no se abre, escribinos a ${ARREPENTIMIENTO.EMAIL} indicando ese código.`,
              "warn"
            );

            openMailClient(subject, body);

          } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = submitLabel;
          }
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

/* =========================================
   GESTOR DE COOKIES - UN SAPITO
========================================= */

(() => {
  "use strict";

  // =====================================
  // CONFIGURACIÓN  (completar con tus IDs)
  // =====================================

  const META_PIXEL_ID = "";   // Ej: "123456789012345"  (vacío = no se carga)
  const GA4_ID = "";          // Ej: "G-XXXXXXXXXX"      (vacío = no se carga)

  const STORAGE_KEY = "unsapito_cookie_consent";
  const CONSENT_VERSION = 1;
  const CONSENT_MAX_AGE_DAYS = 365; // pasado este tiempo se vuelve a preguntar

  const modal = document.getElementById("cookieConsent");

  if (!modal) return;

  const dialog = modal.querySelector(".cookie-consent__dialog");

  const mainView = document.getElementById("cookieMainView");
  const preferencesView = document.getElementById("cookiePreferencesView");

  const analyticsInput = document.getElementById("cookieAnalytics");
  const marketingInput = document.getElementById("cookieMarketing");

  const acceptButton = document.getElementById("cookieAcceptAll");
  const rejectButton = document.getElementById("cookieReject");
  const configureButton = document.getElementById("cookieConfigure");
  const backButton = document.getElementById("cookieBack");
  const saveButton = document.getElementById("cookieSavePreferences");

  const policyLink = modal.querySelector("[data-cookie-policy]");
  const policyModal = document.getElementById("footerModalPrivacy");

  let previousFocus = null;
  let reopenAfterPolicy = false;

  // =====================================
  // UTILIDADES DE COOKIES
  // =====================================

  function setCookie(name, value, days) {
    const secure = location.protocol === "https:" ? "; Secure" : "";

    document.cookie =
      name + "=" + encodeURIComponent(value) +
      "; max-age=" + (days * 24 * 60 * 60) +
      "; path=/; SameSite=Lax" + secure;
  }

  function readCookie(name) {
    const match = document.cookie
      .split("; ")
      .find(row => row.startsWith(name + "="));

    return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
  }

  function deleteCookie(name) {
    const host = location.hostname;
    const parts = host.split(".");
    const domains = [undefined, host, "." + host];

    // También intenta con el dominio padre (ej: .unsapito.com)
    if (parts.length > 2) {
      domains.push("." + parts.slice(-2).join("."));
    }

    domains.forEach(domain => {
      document.cookie =
        name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" +
        (domain ? "; domain=" + domain : "");
    });
  }

  function deleteCookiesWhere(testFn) {
    document.cookie
      .split("; ")
      .map(row => row.split("=")[0])
      .filter(testFn)
      .forEach(deleteCookie);
  }

  // =====================================
  // LEER CONSENTIMIENTO GUARDADO
  // =====================================

  function getConsent() {
    let raw = readCookie(STORAGE_KEY);

    if (!raw) {
      try {
        raw = localStorage.getItem(STORAGE_KEY);
      } catch (error) {
        raw = null;
      }
    }

    if (!raw) return null;

    try {
      const consent = JSON.parse(raw);

      if (
        consent.version !== CONSENT_VERSION ||
        typeof consent.analytics !== "boolean" ||
        typeof consent.marketing !== "boolean"
      ) {
        return null;
      }

      const ageMs = Date.now() - new Date(consent.updatedAt).getTime();

      if (!(ageMs >= 0) || ageMs > CONSENT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000) {
        return null;
      }

      return consent;

    } catch (error) {
      console.warn("No se pudo leer el consentimiento:", error);
      return null;
    }
  }

  // =====================================
  // GUARDAR CONSENTIMIENTO
  // =====================================

  function saveConsent(analytics, marketing) {
    const previous = getConsent();

    const consent = {
      version: CONSENT_VERSION,
      necessary: true,
      analytics: Boolean(analytics),
      marketing: Boolean(marketing),
      updatedAt: new Date().toISOString()
    };

    const serialized = JSON.stringify(consent);
    let stored = false;

    try {
      setCookie(STORAGE_KEY, serialized, CONSENT_MAX_AGE_DAYS);
      stored = readCookie(STORAGE_KEY) !== null;
    } catch (error) {
      console.warn("No se pudo guardar la cookie de consentimiento:", error);
    }

    try {
      localStorage.setItem(STORAGE_KEY, serialized);
      stored = true;
    } catch (error) {
      console.warn("No se pudo guardar en localStorage:", error);
    }

    if (!stored) {
      console.error("No se pudo persistir el consentimiento; se aplica solo en esta visita.");
    }

    // Siempre se aplica y se cierra: el visitante nunca queda atrapado.
    applyConsent(consent, previous);
    closeModal();

    return stored;
  }

  // =====================================
  // CARGA / BLOQUEO DE SCRIPTS
  // =====================================

  let metaPixelLoaded = false;
  let ga4Loaded = false;

  function loadMetaPixel() {
    if (!META_PIXEL_ID || metaPixelLoaded) return;

    metaPixelLoaded = true;

    if (!window.fbq) {
      const fbq = function () {
        fbq.callMethod
          ? fbq.callMethod.apply(fbq, arguments)
          : fbq.queue.push(arguments);
      };

      window.fbq = fbq;
      window._fbq = fbq;
      fbq.push = fbq;
      fbq.loaded = true;
      fbq.version = "2.0";
      fbq.queue = [];

      const script = document.createElement("script");
      script.async = true;
      script.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.appendChild(script);
    }

    window.fbq("consent", "grant");
    window.fbq("init", META_PIXEL_ID);
    window.fbq("track", "PageView");
  }

  function unloadMetaPixel() {
    if (typeof window.fbq === "function") {
      window.fbq("consent", "revoke");
    }

    deleteCookiesWhere(name => name === "_fbp" || name === "_fbc");
  }

  function loadGoogleAnalytics() {
    if (!GA4_ID || ga4Loaded) return;

    ga4Loaded = true;
    window["ga-disable-" + GA4_ID] = false;

    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () {
      window.dataLayer.push(arguments);
    };

    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA4_ID);
    document.head.appendChild(script);

    window.gtag("js", new Date());
    window.gtag("config", GA4_ID, { anonymize_ip: true });
  }

  function unloadGoogleAnalytics() {
    if (GA4_ID) {
      window["ga-disable-" + GA4_ID] = true;
    }

    deleteCookiesWhere(name => name === "_ga" || name.startsWith("_ga_") || name === "_gid");
  }

  // =====================================
  // APLICAR PREFERENCIAS
  // =====================================

  function applyConsent(consent, previous = null) {
    // Marketing (Meta Pixel)
    if (consent.marketing) {
      loadMetaPixel();
    } else if (previous?.marketing || metaPixelLoaded) {
      unloadMetaPixel();
    }

    // Análisis (Google Analytics)
    if (consent.analytics) {
      loadGoogleAnalytics();
    } else if (previous?.analytics || ga4Loaded) {
      unloadGoogleAnalytics();
    }

    // Permite que otros módulos reaccionen al cambio
    window.dispatchEvent(
      new CustomEvent("unsapito:consent-changed", {
        detail: consent
      })
    );
  }

  // =====================================
  // ABRIR MODAL
  // =====================================

  function openModal(showPreferences = false) {
    previousFocus = document.activeElement;

    mainView.hidden = showPreferences;
    preferencesView.hidden = !showPreferences;

    const consent = getConsent();

    analyticsInput.checked = consent?.analytics ?? false;
    marketingInput.checked = consent?.marketing ?? false;

    modal.classList.add("is-visible");
    modal.setAttribute("aria-hidden", "false");

    document.body.classList.add("cookie-modal-open");

    requestAnimationFrame(() => {
      dialog.focus();
    });
  }

  // =====================================
  // CERRAR MODAL
  // =====================================

  function hideModal() {
    modal.classList.remove("is-visible");
    modal.setAttribute("aria-hidden", "true");

    document.body.classList.remove("cookie-modal-open");
  }

  function closeModal() {
    hideModal();

    if (previousFocus && typeof previousFocus.focus === "function") {
      previousFocus.focus();
    }
  }

  // =====================================
  // BOTONES
  // =====================================

  acceptButton.addEventListener("click", () => {
    saveConsent(true, true);
  });

  rejectButton.addEventListener("click", () => {
    saveConsent(false, false);
  });

  configureButton.addEventListener("click", () => {
    mainView.hidden = true;
    preferencesView.hidden = false;
    dialog.focus();
  });

  backButton.addEventListener("click", () => {
    mainView.hidden = false;
    preferencesView.hidden = true;
    dialog.focus();
  });

  saveButton.addEventListener("click", () => {
    saveConsent(
      analyticsInput.checked,
      marketingInput.checked
    );
  });

  // =====================================
  // REABRIR DESDE EL FOOTER
  // =====================================

  document.querySelectorAll("[data-cookie-settings]").forEach(button => {
    button.addEventListener("click", () => {
      openModal(true);
    });
  });

  // =====================================
  // ENLACE A POLÍTICA DE COOKIES
  // =====================================

  /*
    La política de cookies está en la Política de privacidad (sección 7).
    Se oculta el aviso un momento, se abre la política y, al cerrarla,
    el aviso vuelve a aparecer para que el visitante elija.
  */

  if (policyLink) {
    policyLink.addEventListener("click", event => {
      event.preventDefault();

      const trigger = document.querySelector('[data-footer-open="privacy"]');

      if (!trigger) return;

      reopenAfterPolicy = true;
      hideModal();
      trigger.click();
    });
  }

  if (policyModal) {
    new MutationObserver(() => {
      if (reopenAfterPolicy && !policyModal.classList.contains("is-open")) {
        reopenAfterPolicy = false;
        openModal(false);
      }
    }).observe(policyModal, { attributes: true, attributeFilter: ["class"] });
  }

  // =====================================
  // TECLADO: ESCAPE Y TRAMPA DE FOCO
  // =====================================

  modal.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      /*
        No permitimos cerrar el aviso sin elegir.
        El visitante debe aceptar, rechazar o configurar.
      */
      event.preventDefault();
      return;
    }

    if (event.key !== "Tab") return;

    const focusables = Array.from(
      dialog.querySelectorAll("button, a[href], input, [tabindex]:not([tabindex='-1'])")
    ).filter(el => el.offsetParent !== null && !el.disabled);

    if (!focusables.length) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  // =====================================
  // API PÚBLICA (opcional)
  // =====================================

  window.unsapitoCookies = {
    getConsent,
    openSettings: () => openModal(true)
  };

  // =====================================
  // INICIALIZACIÓN: se ejecuta al abrir la página
  // =====================================

  const savedConsent = getConsent();

  if (savedConsent) {
    applyConsent(savedConsent, savedConsent);
  } else {
    openModal(false);
  }

})();