const STORAGE_KEY = 'nhatky_entries';

// Helper to get entries from Supabase
async function getEntries() {
    try {
        const { data, error } = await supabaseClient
            .from('entries')
            .select('*')
            .order('timestamp', { ascending: false });
            
        if (error) {
            console.error('Error fetching entries:', error);
            // Fallback to local storage if Supabase fails (optional)
            const localData = localStorage.getItem(STORAGE_KEY);
            return localData ? JSON.parse(localData) : [];
        }
        
        // Map Supabase rows to our expected object structure
        return data.map(row => ({
            id: row.id,
            text: row.text,
            imageUrl: row.image_url,
            timestamp: row.timestamp
        }));
    } catch (err) {
        console.error('Unexpected error fetching entries:', err);
        return [];
    }
}

// Function to upload base64 to Supabase Storage and get URL
async function uploadImageToSupabase(base64Data) {
    try {
        if (!base64Data || !base64Data.startsWith('data:image')) return base64Data;
        
        // Convert base64 to Blob
        const res = await fetch(base64Data);
        const blob = await res.blob();
        
        const fileName = `photo_${Date.now()}_${Math.floor(Math.random()*1000)}.jpg`;
        
        const { data, error } = await supabaseClient.storage
            .from('photos') // Cần tạo bucket 'photos' trên Supabase Dashboard và set Public !
            .upload(fileName, blob, {
                contentType: 'image/jpeg',
                cacheControl: '3600',
                upsert: false
            });
            
        if (error) {
            console.error("Lỗi upload ảnh:", error);
            return base64Data; // Nếu lỗi upload, fallback xài luôn chuỗi base64
        }
        
        const { data: publicUrlData } = supabaseClient.storage
            .from('photos')
            .getPublicUrl(fileName);
            
        return publicUrlData.publicUrl;
    } catch (e) {
        console.error("Lỗi xử lý ảnh:", e);
        return base64Data;
    }
}

// Helper to save entries to Supabase
async function saveEntry(text, base64ImageUrl) {
    try {
        // First convert base64 image to an actual URL hosted on Supabase Storage
        const finalImageUrl = await uploadImageToSupabase(base64ImageUrl);

        const newEntry = {
            text: text,
            image_url: finalImageUrl,
            timestamp: new Date().toISOString()
        };
        
        const { data, error } = await supabaseClient
            .from('entries')
            .insert([newEntry]);
            
        if (error) {
            console.error('Error saving entry:', error);
            alert('Không thể lưu lên Cloud, đang lưu tạm vào máy...');
            // Fallback to local storage
            const entries = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
            entries.unshift({ id: Date.now(), text, imageUrl, timestamp: newEntry.timestamp });
            localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
            return;
        }
        // Successfully saved
    } catch (err) {
        console.error('Unexpected error saving entry:', err);
    }
}

// Format date to local friendly format
function formatDate(isoString) {
    const date = new Date(isoString);
    const today = new Date();
    const isToday = date.toDateString() === today.toDateString();
    
    if (isToday) return 'Today';
    
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = date.toDateString() === yesterday.toDateString();
    
    if (isYesterday) return 'Yesterday';
    
    return date.toLocaleDateString();
}

function formatTime(isoString) {
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Render entries on the index page
async function renderEntries() {
    const feedContainer = document.getElementById('journal-feed');
    if (!feedContainer) return;

    // Show loading state
    feedContainer.innerHTML = '<div class="text-center p-8"><p class="text-on-surface-variant animate-pulse">Đang tải nhật ký...</p></div>';

    const entries = await getEntries();
    
    if (entries.length === 0) {
        feedContainer.innerHTML = `
            <div class="text-center text-on-surface-variant p-8 w-full mt-10">
                <span class="material-symbols-outlined text-6xl mb-4 opacity-50">auto_stories</span>
                <p class="font-body-md text-lg">Chưa có nhật ký nào. Hãy tạo mới!</p>
            </div>`;
        return;
    }

    // Group entries by date
    const groups = entries.reduce((acc, entry) => {
        const dateStr = formatDate(entry.timestamp);
        if (!acc[dateStr]) acc[dateStr] = [];
        acc[dateStr].push(entry);
        return acc;
    }, {});

    let html = '';
    let dayCount = 0;

    for (const [dateTitle, dayEntries] of Object.entries(groups)) {
        html += `
        <section class="flex flex-col items-center ${dayCount > 0 ? 'mt-md' : ''}">
            <div class="bg-surface/80 backdrop-blur-md px-6 py-2 rounded-full shadow-sm ring-1 ring-white/50 mb-lg relative z-20">
                <h2 class="font-headline-lg text-headline-lg text-primary tracking-tight ${dateTitle !== 'Today' ? 'text-opacity-80' : ''}">${dateTitle}</h2>
            </div>
            <div class="flex flex-col gap-lg w-full">
        `;

        dayEntries.forEach(entry => {
            // For now, if no image provided in add.html, we use a placeholder image
            const imgUrl = entry.imageUrl || 'https://lh3.googleusercontent.com/aida-public/AB6AXuBnw5KhOfukN2ZPogUDxOMpdcVN0pV9t84UVyq0sZaqx-MRyIye9tz1BGasgUHqYQRQ7IFfht8iKF6O2yrGjo9fAedpKZvf_yGObZG5FCDuVdFLw8hPd7LasnOUS0hc9WRBirWbOXI6p6OyjaoPJoq_xXHIdIC8PVNBWLkye2jq8R2tIwAX_EOzzpq65HtQ6vT2NoOljoqdHpFd4jHD2Lbk-NhqGsHMUXM7z_wspvpt_pZNy2HKAR1PZMvgYSkLv_CIDQq_oYNmHdA';
            
            // Randomly alternate entry alignment (left or right) for desktop
            const randAlign = Math.random() > 0.5 ? '-left-16' : '-right-16';

            html += `
            <article class="flex flex-col items-center relative w-full group">
                <div class="absolute ${randAlign} top-4 bg-surface/90 backdrop-blur-sm px-3 py-1 rounded-full shadow-sm ring-1 ring-white/50 z-20 hidden md:block">
                    <span class="font-label-sm text-label-sm text-on-surface-variant">${formatTime(entry.timestamp)}</span>
                </div>
                <div class="w-full max-w-[360px] flex flex-col gap-3">
                    <div class="relative rounded-[2rem] overflow-hidden shadow-[0_12px_32px_rgba(106,84,138,0.12)] ring-1 ring-white/80 bg-surface-container-lowest transition-transform duration-300 hover:-translate-y-1">
                        <div class="absolute md:hidden top-3 left-3 bg-surface/60 backdrop-blur-md px-2.5 py-0.5 rounded-full z-20">
                            <span class="font-label-sm text-[10px] text-on-surface">${formatTime(entry.timestamp)}</span>
                        </div>
                        <img src="${imgUrl}" class="w-full aspect-square object-cover" />
                        <div class="absolute inset-0 bg-gradient-to-t from-surface-tint/10 to-transparent pointer-events-none mix-blend-overlay"></div>
                    </div>
                    <p class="font-caption-handwritten text-caption-handwritten text-on-surface text-center px-4">${entry.text}</p>
                </div>
            </article>
            `;
        });

        html += `
            </div>
        </section>
        `;
        dayCount++;
    }

    feedContainer.innerHTML = html;
}

// Setup Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    // If we are on index.html
    renderEntries();

    const newEntryBtns = [
        document.getElementById('add-photo-btn'),
        document.getElementById('new-entry-btn'),
        document.getElementById('nav-btn-mobile')
    ];
    
    newEntryBtns.forEach(btn => {
        if (btn) {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                window.location.href = 'add.html';
            });
        }
    });

    // Setup for add.html
    const inputField = document.getElementById('note-input');
    const saveBtn = document.getElementById('save-btn');
    const closeBtn = document.getElementById('close-btn');
    
    // Camera logic
    const videoFeed = document.getElementById('camera-feed');
    const canvas = document.getElementById('camera-canvas');

    if (videoFeed) {
        // Request camera access
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
            .then(stream => {
                videoFeed.srcObject = stream;
            })
            .catch(err => {
                console.error("Camera access denied:", err);
                // Camera access refused or not available
            });
    }

    if (saveBtn && inputField) {
        saveBtn.addEventListener('click', async () => {
            const text = inputField.value.trim();
            if (text) {
                // Show a loading text or disable button during save
                saveBtn.disabled = true;
                saveBtn.innerHTML = '<span class="material-symbols-outlined animate-spin">sync</span>';
                
                let imgData;
                
                // Capture from video if available
                if (videoFeed && videoFeed.srcObject && canvas) {
                    canvas.width = videoFeed.videoWidth || 640;
                    canvas.height = videoFeed.videoHeight || 480;
                    const context = canvas.getContext('2d');
                    context.drawImage(videoFeed, 0, 0, canvas.width, canvas.height);
                    imgData = canvas.toDataURL('image/jpeg', 0.8);
                }
                
                if (!imgData) {
                    // Fallback mockup
                    const randomImgs = [
                        'https://lh3.googleusercontent.com/aida-public/AB6AXuAYDh6KA5FjT7Z931ePHAfmJEiQTRSxPnQjbVZCb63gvLckvs6kMijfJ5M36XqAw2IKWQYOmgaq0OJNllmbsTVLswlECmYvp8vvMm4xZ3YwV_0cUzS8UGVavvA6oXjzn8NiHAN84Xtd5tcfCZ248OOJb_QUwgCN9a4PNz_Yn298M42chKVZucSKlKZu-wApstXo23UeXu4CGKt6JK7SCfIRxi4EOb-zvRYyaQ5opn7k62Kdd4rwOzBiXVm5PsM38zDgdvwo-MEd7R8',
                        'https://lh3.googleusercontent.com/aida-public/AB6AXuBuLtaG90hj2sOiS7RZtnIVi_qGjkk7ovL5ZP5gJqhLogLz7MZpBFplMLYzTtMOfxj4X2Zvzo9UhCJ9pUtM5oC3_yG3rDURSxQUXiSfowkTzaxshO01E0bvPgdAXggrcNJMkDh_ub-Eqi7CHKnronvxi2yALFHIgp5aPA3VWGyF3naEaVrraqkpIf8HRmHbOv9kZAiOimT-llBLiDTy-q2BZMzYlGUxdBS3g0ttQxTsXghj-MICAOlbjGmOZXQKYDqqaq5XpV8mkX0',
                        'https://lh3.googleusercontent.com/aida-public/AB6AXuBaFNRUm7OSkGPdvYDi93AkHBKhOZ9UDDHgLk_vSH7A49Ji_Z_1DJcI46LtIt9BnoRZePf1jiFIEFT3HpGfQ0A3sHV_XD7NJEha6FhGmixi9rqCZHnl-UdWkqbX1vf7D7KAPBrH05eQ5kDC9IoN6CqrfEOhcBXq-xmaZSHG6z7FKUflxdih09sly-t024tRQfKUffz4tovbpMNgMVrOeCT494421p62vpGHV4mQ3cIeqkioiShy4WAQRoGeY4lpRxQy9MA4ASqhcgU'
                    ];
                    imgData = randomImgs[Math.floor(Math.random() * randomImgs.length)];
                }

                await saveEntry(text, imgData);
                
                // Stop the camera before leaving
                if (videoFeed && videoFeed.srcObject) {
                    videoFeed.srcObject.getTracks().forEach(track => track.stop());
                }
                
                window.location.href = 'index.html';
            } else {
                alert("Hãy nhập một dòng nhật ký trước khi lưu nhé!");
            }
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            window.location.href = 'index.html';
        });
    }
});

// Custom query selector fallback for ":has" support in older browsers (rudimentary)
if (!CSS.supports('selector(:has(*))')) {
    // Basic fallback - just find buttons and check innerHTML if needed
}