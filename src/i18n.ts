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
export function deletePrompt(title:string,date:string){
 const messages={en:'Delete meeting and all notes?', 'zh-Hant':'刪除會議及所有筆記？','zh-Hans':'删除会议及所有笔记？',ja:'会議とすべてのメモを削除しますか？',ko:'회의와 모든 메모를 삭제할까요?',es:'¿Eliminar la reunión y todas las notas?',fr:'Supprimer la réunion et toutes les notes ?',de:'Besprechung und alle Notizen löschen?',pt:'Excluir reunião e todas as notas?',vi:'Xóa cuộc họp và tất cả ghi chú?',th:'ลบการประชุมและบันทึกทั้งหมดหรือไม่',id:'Hapus rapat dan semua catatan?'};
 return `${messages[locale as keyof typeof messages]??messages.en}\n${date} · ${title||t('title')}`;
}
const lang=globalThis.navigator?.language??'en';
const locale=lang.startsWith('zh')?(/TW|HK|MO|Hant/i.test(lang)?'zh-Hant':'zh-Hans'):lang.split('-')[0];
const actions={en:['Cancel','Delete'],'zh-Hant':['取消','刪除'],'zh-Hans':['取消','删除'],ja:['キャンセル','削除'],ko:['취소','삭제'],es:['Cancelar','Eliminar'],fr:['Annuler','Supprimer'],de:['Abbrechen','Löschen'],pt:['Cancelar','Excluir'],vi:['Hủy','Xóa'],th:['ยกเลิก','ลบ'],id:['Batal','Hapus']};
const agentKeys=['addChat','askAgent','transcript','notifyAgent','finish','resend','drafted','queued','agentError'] as const;
export const agentLabels={
 en:['Add to Chat','Ask Agent','Transcript','Notify Agent when finished','Recording ended and transcript complete','Resend to Agent','Added to draft','Queued','Could not confirm. Check chat before retrying.'],
 'zh-Hant':['加入對話','詢問 Agent','逐字稿','完成時通知 Agent','錄音已結束，確認轉錄完成','重新通知 Agent','已加入草稿','已排入佇列','無法確認，重試前請先檢查對話。'],
 'zh-Hans':['加入对话','询问 Agent','逐字稿','完成时通知 Agent','录音已结束，确认转录完成','重新通知 Agent','已加入草稿','已排队','无法确认，请先检查对话再重试。'],
 ja:['チャットに追加','Agent に質問','文字起こし','完了時に Agent に通知','録音終了と文字起こし完了を確認','Agent に再通知','下書きに追加しました','受付済み','確認できません。再試行前にチャットを確認してください。'],
 ko:['채팅에 추가','Agent에게 질문','녹취록','완료 시 Agent에게 알림','녹음 종료 및 전사 완료 확인','Agent에게 다시 알림','초안에 추가됨','대기열에 추가됨','확인할 수 없습니다. 재시도 전에 채팅을 확인하세요.'],
 es:['Añadir al chat','Preguntar al Agent','Transcripción','Avisar al Agent al finalizar','Confirmar fin de grabación y transcripción','Volver a avisar al Agent','Añadido al borrador','En cola','Sin confirmar. Revisa el chat antes de reintentar.'],
 fr:['Ajouter au chat','Demander à Agent','Transcription','Prévenir Agent à la fin','Confirmer la fin de l’enregistrement et de la transcription','Prévenir à nouveau Agent','Ajouté au brouillon','En attente','Non confirmé. Vérifiez le chat avant de réessayer.'],
 de:['Zum Chat hinzufügen','Agent fragen','Transkript','Agent bei Abschluss informieren','Aufnahme und Transkription als beendet bestätigen','Agent erneut informieren','Zum Entwurf hinzugefügt','Eingereiht','Unbestätigt. Vor erneutem Versuch Chat prüfen.'],
 pt:['Adicionar ao chat','Perguntar ao Agent','Transcrição','Avisar o Agent ao terminar','Confirmar fim da gravação e da transcrição','Avisar o Agent novamente','Adicionado ao rascunho','Na fila','Sem confirmação. Verifique o chat antes de tentar novamente.'],
 vi:['Thêm vào trò chuyện','Hỏi Agent','Bản chép lời','Báo cho Agent khi xong','Xác nhận đã ghi âm và chép lời xong','Báo lại cho Agent','Đã thêm vào bản nháp','Đã xếp hàng','Chưa xác nhận. Kiểm tra trò chuyện trước khi thử lại.'],
 th:['เพิ่มในแชต','ถาม Agent','บันทึกถอดเสียง','แจ้ง Agent เมื่อเสร็จ','ยืนยันว่าบันทึกและถอดเสียงเสร็จแล้ว','แจ้ง Agent อีกครั้ง','เพิ่มในฉบับร่างแล้ว','เข้าคิวแล้ว','ยืนยันไม่ได้ โปรดตรวจสอบแชตก่อนลองอีกครั้ง'],
 id:['Tambahkan ke obrolan','Tanya Agent','Transkrip','Beri tahu Agent saat selesai','Konfirmasi rekaman dan transkripsi selesai','Beri tahu Agent lagi','Ditambahkan ke draf','Dalam antrean','Belum dikonfirmasi. Periksa obrolan sebelum mencoba lagi.']
} satisfies Record<keyof typeof labels,string[]>;
export function t(key:typeof keys[number]|'cancel'|'delete'|typeof agentKeys[number]){
 const index=agentKeys.findIndex(k=>k===key);
 if(index>=0)return (agentLabels[locale as keyof typeof labels]??agentLabels.en)[index]!;
 if(key==='cancel'||key==='delete')return (actions[locale as keyof typeof actions]??actions.en)[key==='cancel'?0:1]!;
 return (labels[locale as keyof typeof labels]??labels.en)[keys.findIndex(k=>k===key)]!;
}
