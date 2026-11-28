const api = "https://www.themealdb.com/api/json/v1/1/";
const translationApi = "https://api.mymemory.translated.net/get";

// 1. BAHAN INDONESIA KE INGGRIS UNTUK PENCARIAN
const bahanInggris = {
    telur: "egg", ayam: "chicken", sapi: "beef", daging: "beef",
    ikan: "fish", udang: "prawns", cumi: "squid", sosis: "sausage",
    bakso: "meatball", tahu: "tofu", tempe: "tempeh",

    kentang: "potato", wortel: "carrot", tomat: "tomato",
    bayam: "spinach", kangkung: "water spinach", brokoli: "broccoli",
    kol: "cabbage", sawi: "bok choy", timun: "cucumber",
    terong: "aubergine", jagung: "corn", buncis: "green beans",
    jamur: "mushrooms", paprika: "pepper", labu: "pumpkin",

    bawang: "onion", "bawang merah": "shallot",
    "bawang putih": "garlic", cabai: "chili", jahe: "ginger",
    kunyit: "turmeric", lengkuas: "galangal",
    serai: "lemongrass", kemiri: "candlenut",
    ketumbar: "coriander", lada: "pepper",

    nasi: "rice", beras: "rice", mie: "noodles",
    pasta: "pasta", roti: "bread", tepung: "flour",
    oatmeal: "oats", bihun: "rice noodles",

    keju: "cheese", susu: "milk", mentega: "butter",
    margarin: "margarine", santan: "coconut milk",
    kecap: "soy sauce", madu: "honey", gula: "sugar",
    garam: "salt", minyak: "oil",

    pisang: "banana", apel: "apple", jeruk: "orange",
    nanas: "pineapple", alpukat: "avocado"
};


// 2. CACHE TERJEMAHAN
const cacheTerjemahan = {};


// 3. FUNGSI TERJEMAHAN OTOMATIS
async function terjemahkanTeks(teks) {
    if (!teks?.trim()) return teks;
    if (cacheTerjemahan[teks]) return cacheTerjemahan[teks];

    try {
        const response = await fetch(
            `${translationApi}?q=${encodeURIComponent(teks)}&langpair=en|id`
        );

        if (!response.ok) throw new Error("Gagal menerjemahkan");

        const data = await response.json();
        const hasil = data.responseData?.translatedText;

        if (data.responseStatus === 200 && hasil) {
            cacheTerjemahan[teks] = hasil;
            return hasil;
        }

    } catch (error) {
        console.error("Kesalahan terjemahan:", error);
    }

    return teks;
}


// 4. MEMECAH TEKS PANJANG
function pecahInstruksi(teks, batas = 450) {
    const kalimat = teks.match(/[^.!?]+[.!?]*\s*|.+$/g) || [teks];
    const bagian = [];
    let temp = "";

    for (const item of kalimat) {
        const kalimatTrim = item.trim();
        if (!kalimatTrim) continue;

        if ((temp + " " + kalimatTrim).trim().length > batas) {
            if (temp) bagian.push(temp);
            temp = kalimatTrim;
        } else {
            temp = (temp + " " + kalimatTrim).trim();
        }
    }

    if (temp) bagian.push(temp);
    return bagian;
}


// 5. MENERJEMAHKAN INSTRUKSI PER BAGIAN
async function terjemahkanInstruksi(teks) {
    if (!teks?.trim()) return "Cara membuat tidak tersedia.";

    const bagian = pecahInstruksi(teks);

    return (await Promise.all(
        bagian.map(item => terjemahkanTeks(item))
    )).join(" ");
}


// 6. MENCARI RESEP
async function cariResep() {
    const input = document.getElementById("bahan").value;
    const hasil = document.getElementById("hasil");

    const bahan = input.toLowerCase()
        .split(",")
        .map(item => item.trim())
        .filter(Boolean);

    if (!bahan.length) {
        hasil.innerHTML = "<p>Masukkan bahan makanan terlebih dahulu!</p>";
        return;
    }

    hasil.innerHTML = "<p>Sedang mencari resep...</p>";

    try {
        const daftar = [];

        for (const item of bahan) {
            const nama = bahanInggris[item] || item;

            const response = await fetch(
                api + "filter.php?i=" + encodeURIComponent(nama)
            );

            if (!response.ok) throw new Error("Gagal mengambil resep");

            const data = await response.json();
            if (data.meals) daftar.push(...data.meals);
        }

        const unik = [...new Map(
            daftar.map(resep => [resep.idMeal, resep])
        ).values()].slice(0, 8);

        if (!unik.length) {
            hasil.innerHTML = "<p>Resep tidak ditemukan. Coba bahan lain!</p>";
            return;
        }

        hasil.innerHTML = unik.map(resep => `
            <div class="resep">
                <img src="${resep.strMealThumb}" alt="${resep.strMeal}">
                <h3>${resep.strMeal}</h3>
                <button onclick="detailResep('${resep.idMeal}')">
                    Lihat Resep
                </button>
            </div>
        `).join("");

    } catch (error) {
        console.error(error);
        hasil.innerHTML = "<p>Gagal mengambil data. Periksa internet kamu.</p>";
    }
}


// 7. DETAIL RESEP DAN TERJEMAHAN
async function detailResep(id) {
    const hasil = document.getElementById("hasil");
    hasil.innerHTML = "<p>Memuat dan menerjemahkan resep...</p>";

    try {
        const response = await fetch(api + "lookup.php?i=" + id);
        if (!response.ok) throw new Error("Gagal mengambil detail resep");

        const data = await response.json();
        if (!data.meals) throw new Error("Resep tidak ditemukan");

        const resep = data.meals[0];

        // Mengambil bahan dan ukuran
        const daftarBahan = [];

        for (let i = 1; i <= 20; i++) {
            const nama = resep["strIngredient" + i];
            const jumlah = resep["strMeasure" + i];

            if (nama?.trim()) {
                daftarBahan.push(`${nama.trim()} - ${jumlah?.trim() || ""}`);
            }
        }

        // Menerjemahkan bahan, nama resep, dan instruksi
        const [bahan, namaResep, instruksi] = await Promise.all([
            Promise.all(daftarBahan.map(item => terjemahkanTeks(item))),
            terjemahkanTeks(resep.strMeal),
            terjemahkanInstruksi(resep.strInstructions)
        ]);

        // Menampilkan detail
        hasil.innerHTML = `
            <div class="resep" style="grid-column: 1 / -1">
                <button onclick="cariResep()">Kembali</button>
                <h2>${namaResep}</h2>
                <img src="${resep.strMealThumb}" alt="${namaResep}">
                <h3>Bahan-bahan:</h3>
                <ul>${bahan.map(item => `<li>${item}</li>`).join("")}</ul>
                <h3>Cara Membuat:</h3>
                <p>${instruksi}</p>
            </div>
        `;

    } catch (error) {
        console.error(error);
        hasil.innerHTML = "<p>Gagal memuat detail resep. Silakan coba lagi.</p>";
    }
}