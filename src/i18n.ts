/** @module meeting-notes/i18n */
const keys=['new','list','title','date','body','points','decisions','actions','undo','saved','saving','error','retry','added','readonly','empty'] as const;
export const labels={
 en:['New meeting','Meetings','Untitled meeting','Date','Write notes here or ask the Agent to add them…','Key points','Decisions','Action items','Undo','Saved','Saving…','Could not save or sync','Retry','Notes added','Read only','Select a meeting or start a new one.'],
 'zh-Hant':['新增會議','會議記錄','未命名會議','日期','在這裡記錄，或請左邊的 Agent 幫你整理…','重點','決定','待辦','撤銷','已儲存','儲存中…','儲存或同步失敗','重試','已加入記錄','唯讀','選擇一場會議，或新增會議。'],
 'zh-Hans':['新增会议','会议记录','未命名会议','日期','在这里记录，或请左侧的 Agent 帮你整理…','重点','决定','待办','撤销','已保存','保存中…','保存或同步失败','重试','已加入记录','只读','选择会议或新增会议。'],
 ja:['新規会議','議事録','無題の会議','日付','メモを書くか、Agent に依頼…','要点','決定','タスク','元に戻す','保存済み','保存中…','保存または同期に失敗','再試行','追加しました','読み取り専用','会議を選択または作成してください。'],
 ko:['새 회의','회의록','제목 없는 회의','날짜','직접 쓰거나 Agent에게 요청…','요점','결정','할 일','실행 취소','저장됨','저장 중…','저장 또는 동기화 실패','다시 시도','추가됨','읽기 전용','회의를 선택하거나 만드세요.'],
 es:['Nueva reunión','Reuniones','Sin título','Fecha','Escribe o pide ayuda al Agent…','Puntos clave','Decisiones','Tareas','Deshacer','Guardado','Guardando…','Error al guardar o sincronizar','Reintentar','Notas añadidas','Solo lectura','Elige o crea una reunión.'],
 fr:['Nouvelle réunion','Réunions','Sans titre','Date','Écrivez ou demandez à Agent…','Points clés','Décisions','Actions','Annuler','Enregistré','Enregistrement…','Erreur de sauvegarde ou synchronisation','Réessayer','Notes ajoutées','Lecture seule','Sélectionnez ou créez une réunion.'],
 de:['Neues Treffen','Treffen','Ohne Titel','Datum','Notizen schreiben oder Agent fragen…','Kernpunkte','Beschlüsse','Aufgaben','Rückgängig','Gespeichert','Speichern…','Speichern oder Abgleich fehlgeschlagen','Erneut versuchen','Notizen ergänzt','Nur Lesen','Treffen wählen oder erstellen.'],
 pt:['Nova reunião','Reuniões','Sem título','Data','Escreva ou peça ao Agent…','Pontos principais','Decisões','Tarefas','Desfazer','Salvo','Salvando…','Erro ao salvar ou sincronizar','Tentar de novo','Notas adicionadas','Somente leitura','Escolha ou crie uma reunião.'],
 vi:['Cuộc họp mới','Cuộc họp','Chưa đặt tên','Ngày','Viết hoặc nhờ Agent…','Ý chính','Quyết định','Việc cần làm','Hoàn tác','Đã lưu','Đang lưu…','Lỗi lưu hoặc đồng bộ','Thử lại','Đã thêm','Chỉ đọc','Chọn hoặc tạo cuộc họp.'],
 th:['ประชุมใหม่','การประชุม','ไม่มีชื่อ','วันที่','เขียนหรือขอให้ Agent ช่วย…','ประเด็นหลัก','มติ','งาน','เลิกทำ','บันทึกแล้ว','กำลังบันทึก…','บันทึกหรือซิงค์ไม่สำเร็จ','ลองอีกครั้ง','เพิ่มแล้ว','อ่านอย่างเดียว','เลือกหรือสร้างการประชุม'],
 id:['Rapat baru','Rapat','Tanpa judul','Tanggal','Tulis atau minta bantuan Agent…','Poin utama','Keputusan','Tugas','Urungkan','Tersimpan','Menyimpan…','Gagal menyimpan atau sinkronisasi','Coba lagi','Catatan ditambahkan','Hanya baca','Pilih atau buat rapat.']
};
const lang=globalThis.navigator?.language??'en';
const locale=lang.startsWith('zh')?(/TW|HK|MO|Hant/i.test(lang)?'zh-Hant':'zh-Hans'):lang.split('-')[0];
export function t(key:typeof keys[number]){return (labels[locale as keyof typeof labels]??labels.en)[keys.indexOf(key)]!}
