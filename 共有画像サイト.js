import { initializeApp } from "https://gstatic.com";
import { getFirestore, collection, addDoc, getDocs, getDoc, doc, query, where, orderBy } from "https://gstatic.com";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://gstatic.com";

// 👇【ここにあなたのFirebase設定を貼り付けます】
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_://firebaseapp.com",
    projectId: "YOUR_PROJECT",
    storageBucket: "YOUR_://appspot.com",
    messagingSenderId: "YOUR_ID",
    appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const storage = getStorage(app);

// -------------------------------------------------------------
// 🔄 ルーティング処理 (URLのパラメータで画面切り替え)
// -------------------------------------------------------------
const urlParams = new URLSearchParams(window.location.search);
const viewUser = urlParams.get('user'); 
const viewPostId = urlParams.get('id'); 

if (viewUser) {
    showPage('page-profile');
    loadProfilePage(viewUser);
} else if (viewPostId) {
    showPage('page-detail');
    loadDetailPage(viewPostId);
} else {
    showPage('page-home');
    loadTopPage();
}

function showPage(pageId) {
    document.getElementById('page-home').classList.add('hidden');
    document.getElementById('page-profile').classList.add('hidden');
    document.getElementById('page-detail').classList.add('hidden');
    
    // 表示したいページだけhiddenを外す
    const targetPage = document.getElementById(pageId);
    if (pageId === 'page-profile') {
        targetPage.classList.remove('hidden');
        targetPage.classList.add('flex'); // プロフィールページは横並び(flex)にする
    } else {
        targetPage.classList.remove('hidden');
    }
    
    if (pageId !== 'page-home') {
        document.getElementById('nav-upload-btn').classList.add('hidden');
    }
}

// -------------------------------------------------------------
// 📤 画像のアップロード処理
// -------------------------------------------------------------
const uploadForm = document.getElementById('upload-form');
if (uploadForm) {
    uploadForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btnSubmit = document.getElementById('btn-submit');
        btnSubmit.disabled = true;
        btnSubmit.innerText = "Pushing commits...";

        const author = document.getElementById('input-author').value.trim().toLowerCase(); // 英小文字に統一
        const title = document.getElementById('input-title').value.trim();
        const desc = document.getElementById('input-desc').value.trim();
        const file = document.getElementById('input-file').files[0];

        try {
            const storageRef = ref(storage, `photos/${Date.now()}_${file.name}`);
            const snapshot = await uploadBytes(storageRef, file);
            const fileUrl = await getDownloadURL(snapshot.ref);

            await addDoc(collection(db, "posts"), {
                author: author,
                title: title,
                desc: desc,
                url: fileUrl,
                createdAt: Date.now()
            });

            alert('Successfully committed to main branch!');
            window.location.href = 'index.html';
        } catch (error) {
            console.error(error);
            alert('Error: Please check your Firebase Security Rules.');
            btnSubmit.disabled = false;
            btnSubmit.innerText = "Create repository (Commit)";
        }
    });
}

// -------------------------------------------------------------
// 🏠 画面構築 (GitHub風カードの生成)
// -------------------------------------------------------------
function createCardHtml(postData, id) {
    return `
        <div class="repo-card bg-[#161b22] border border-[#30363d] rounded-md overflow-hidden flex flex-col cursor-pointer shadow-md" id="card-${id}">
            <div class="aspect-video bg-[#0d1117] overflow-hidden border-b border-[#30363d]">
                <img src="${postData.url}" alt="${postData.title}" class="w-full h-full object-cover">
            </div>
            <div class="p-4 flex-grow flex flex-col justify-between">
                <div>
                    <h3 class="font-semibold text-sm text-[#58a6ff] hover:underline line-clamp-1">${postData.title}</h3>
                    <p class="text-xs text-[#8b949e] mt-2 line-clamp-2">${postData.desc || 'No description provided.'}</p>
                </div>
                <div class="mt-4 pt-3 border-t border-[#30363d] text-xs text-[#8b949e]" id="author-link-${id}">
                    by <span class="text-[#c9d1d9] font-medium hover:text-[#58a6ff] hover:underline">@${postData.author}</span>
                </div>
            </div>
        </div>
    `;
}

function setupCardEvents(id, author) {
    document.getElementById(`card-${id}`).addEventListener('click', () => {
        window.location.href = `?id=${id}`;
    });
    document.getElementById(`author-link-${id}`).addEventListener('click', (e) => {
        e.stopPropagation(); 
        window.location.href = `?user=${author}`;
    });
}

async function loadTopPage() {
    const container = document.getElementById('gallery-all');
    const q = query(collection(db, "posts"), orderBy("createdAt", "desc"));
    const querySnapshot = await getDocs(q);
    
    querySnapshot.forEach((doc) => {
        container.insertAdjacentHTML('beforeend', createCardHtml(doc.data(), doc.id));
        setupCardEvents(doc.id, doc.data().author);
    });
}

async function loadProfilePage(authorName) {
    document.getElementById('profile-name').innerText = authorName;
    document.getElementById('profile-avatar').innerText = authorName.charAt(0).toUpperCase();

    const container = document.getElementById('gallery-profile');
    const q = query(collection(db, "posts"), where("author", "==", authorName), orderBy("createdAt", "desc"));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
        container.innerHTML = `<p class="text-[#8b949e] text-sm py-8">This user has no repositories.</p>`;
        return;
    }
    querySnapshot.forEach((doc) => {
        container.insertAdjacentHTML('beforeend', createCardHtml(doc.data(), doc.id));
        setupCardEvents(doc.id, doc.data().author);
    });
}

async function loadDetailPage(postId) {
    const docRef = doc(db, "posts", postId);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
        alert('Repository not found.');
        window.location.href = 'index.html';
        return;
    }

    const data = docSnap.data();
    document.getElementById('detail-img').src = data.url;
    document.getElementById('detail-img').alt = data.title;
    document.getElementById('detail-title').innerText = data.title;
    document.getElementById('detail-desc').innerText = data.desc;
    
    const authorLink = document.getElementById('detail-author-link');
    authorLink.innerText = data.author;
    authorLink.href = `?user=${data.author}`;

    document.getElementById('btn-download').addEventListener('click', () => {
        downloadImage(data.url, `${data.title}.jpg`);
    });
}

function downloadImage(imageUrl, fileName) {
    fetch(imageUrl)
        .then(response => response.blob())
        .then(blob => {
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        })
        .catch(() => alert('Download failed.'));
}
