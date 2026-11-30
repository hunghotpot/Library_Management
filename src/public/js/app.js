// Hiệu ứng chuyển trang có thể bị trình duyệt bỏ qua (trang đã hiện trước đó, tab ẩn...): khi đó chuyển trang
// như thường, không để lời hứa bị từ chối hiện thành lỗi ở console.
['pagereveal', 'pageswap'].forEach(function (name) {
  window.addEventListener(name, function (event) {
    var transition = event.viewTransition;
    if (!transition) return;
    ['ready', 'finished', 'updateCallbackDone'].forEach(function (key) {
      if (transition[key]) transition[key].catch(function () {});
    });
  });
});

// Hộp thoại xác nhận (form có data-confirm) và modal thêm/sửa (nút có data-modal-open).
// Tùy chọn cho hộp xác nhận: data-confirm-title, data-confirm-action (nhãn nút), data-confirm-tone ("danger" mặc định
// hoặc "primary"), data-confirm-items (JSON danh sách), data-confirm-highlight (dòng nhấn mạnh),
// data-confirm-focus ("cancel" để focus sẵn vào nút Quay lại), data-confirm-highlight-tone ("danger" cho khoản tiền).
(function () {
  var confirmDialog = document.getElementById('confirm-dialog');
  var returnFocusTo = null;

  // Trạng thái "đang xử lý": phản hồi tức thì khi gửi biểu mẫu POST và chặn bấm đúp (ví dụ Duyệt hai lần).
  function markBusy(form) {
    form.dataset.busy = '1';
    form.setAttribute('aria-busy', 'true');
    Array.prototype.forEach.call(form.querySelectorAll('button[type="submit"]'), function (b) {
      b.classList.add('is-busy');
      b.setAttribute('aria-disabled', 'true');
    });
  }
  // Quay lại bằng nút Back (trang lấy từ bộ nhớ đệm) thì bỏ trạng thái đang xử lý
  window.addEventListener('pageshow', function (event) {
    if (!event.persisted) return;
    Array.prototype.forEach.call(document.querySelectorAll('form[data-busy]'), function (form) {
      delete form.dataset.busy;
      form.removeAttribute('aria-busy');
      Array.prototype.forEach.call(form.querySelectorAll('.is-busy'), function (b) {
        b.classList.remove('is-busy');
        b.removeAttribute('aria-disabled');
      });
    });
  });

  function setText(id, text) {
    var el = document.getElementById(id);
    el.textContent = text || '';
    el.hidden = !text;
  }

  // Trả focus về phần tử đã mở hộp thoại, để người dùng bàn phím không bị mất vị trí
  document.addEventListener('close', function (event) {
    if (event.target.tagName === 'DIALOG' && returnFocusTo && document.contains(returnFocusTo)) {
      returnFocusTo.focus();
    }
  }, true);

  document.addEventListener('submit', function (event) {
    if (event.defaultPrevented) return;
    var form = event.target;
    var method = String((form.getAttribute && form.getAttribute('method')) || 'get').toLowerCase();
    if (method !== 'post') return; // form tìm kiếm (GET) và hộp thoại xác nhận (dialog) không cần trạng thái đang xử lý
    if (form.dataset.busy === '1') { event.preventDefault(); return; }
    // Biểu mẫu đang bị chặn (vd giỏ sách có lý do không gửi được): đưa focus tới khối lý do; máy chủ vẫn kiểm tra lại
    var blockedId = form.getAttribute('data-blocked');
    if (blockedId) {
      event.preventDefault();
      var reason = document.getElementById(blockedId);
      if (reason) { reason.scrollIntoView({ block: 'center' }); reason.focus(); }
      return;
    }
    var message = form.getAttribute('data-confirm');
    if (!message || form.dataset.confirmed === '1' || !confirmDialog) { markBusy(form); return; }
    event.preventDefault();
    returnFocusTo = event.submitter || document.activeElement;

    var tone = form.getAttribute('data-confirm-tone') || 'danger';
    var okButton = document.getElementById('confirm-ok');
    var cancelButton = document.getElementById('confirm-cancel');
    // Dự phòng: tiêu đề và nhãn nút xác nhận lấy theo nút người dùng vừa bấm (nêu đúng động từ), không dùng "Xác nhận/Đồng ý" chung
    var triggerText = String((returnFocusTo && returnFocusTo.textContent) || '').replace(/\s+/g, ' ').trim();
    document.getElementById('confirm-title').textContent = form.getAttribute('data-confirm-title') || triggerText || 'Xác nhận';
    setText('confirm-message', message);
    setText('confirm-highlight', form.getAttribute('data-confirm-highlight'));
    document.getElementById('confirm-highlight').className = 'dialog__highlight' +
      (form.getAttribute('data-confirm-highlight-tone') === 'danger' ? ' dialog__highlight--danger' : '');
    okButton.textContent = form.getAttribute('data-confirm-action') || triggerText || 'Đồng ý';
    okButton.className = 'btn ' + (tone === 'primary' ? 'btn--primary' : 'btn--danger');

    var list = document.getElementById('confirm-items');
    list.textContent = '';
    var items = [];
    try { items = JSON.parse(form.getAttribute('data-confirm-items') || '[]'); } catch (e) { items = []; }
    items.forEach(function (text) {
      var li = document.createElement('li');
      li.textContent = text;
      list.appendChild(li);
    });
    list.hidden = items.length === 0;

    // Hành động nguy hiểm hoặc có hậu quả tiền bạc: focus sẵn vào "Quay lại" để Enter không xác nhận nhầm
    var focusCancel = (form.getAttribute('data-confirm-focus') || (tone === 'danger' ? 'cancel' : 'ok')) === 'cancel';
    okButton.autofocus = !focusCancel;
    cancelButton.autofocus = focusCancel;

    confirmDialog.returnValue = '';
    confirmDialog.addEventListener('close', function onClose() {
      confirmDialog.removeEventListener('close', onClose);
      if (confirmDialog.returnValue === 'ok') {
        form.dataset.confirmed = '1';
        markBusy(form);
        form.submit();
      }
    });
    confirmDialog.showModal();
    (focusCancel ? cancelButton : okButton).focus();
  });

  document.addEventListener('click', function (event) {
    var opener = event.target.closest('[data-modal-open]');
    if (opener) {
      var dialog = document.getElementById(opener.getAttribute('data-modal-open'));
      var form = dialog.querySelector('form');
      returnFocusTo = opener;
      form.reset();
      form.action = opener.getAttribute('data-action') || form.action;
      var title = dialog.querySelector('[data-modal-title]');
      if (title) {
        if (opener.getAttribute('data-title')) title.textContent = opener.getAttribute('data-title');
        if (!title.id) title.id = dialog.id + '-title';
        dialog.setAttribute('aria-labelledby', title.id);
      }
      var values = JSON.parse(opener.getAttribute('data-values') || '{}');
      Object.keys(values).forEach(function (name) {
        var field = form.elements[name];
        if (field) field.value = values[name] == null ? '' : values[name];
      });
      dialog.showModal();
      // Sửa: chọn sẵn chữ trong ô đầu để gõ đè ngay
      var first = form.querySelector('input:not([type="hidden"]), textarea');
      if (first && first.select && Object.keys(values).length) first.select();
      return;
    }
    var closer = event.target.closest('[data-modal-close]');
    if (closer) closer.closest('dialog').close();
  });
})();

// Ô tìm và chọn sách khi lập phiếu mượn trực tiếp (T14): gọi /librarian/books/search, thêm vào danh sách đã chọn.
(function () {
  var picker = document.querySelector('[data-book-picker]');
  if (!picker) return;

  var max = parseInt(picker.getAttribute('data-max'), 10) || 5;
  var input = picker.querySelector('#book-search');
  var results = picker.querySelector('#book-results');
  var chosen = picker.querySelector('[data-picker-chosen]');
  var message = picker.querySelector('[data-picker-message]');
  var counter = picker.querySelector('[data-picker-count]');
  var empty = picker.querySelector('[data-picker-empty]');
  var timer = null;
  var requestId = 0;

  function chosenIds() {
    return Array.prototype.map.call(chosen.querySelectorAll('input[name="ma_sach"]'), function (el) { return el.value; });
  }

  function refresh() {
    var n = chosenIds().length;
    counter.textContent = n;
    empty.hidden = n > 0;
    document.dispatchEvent(new CustomEvent('picker:change'));
  }

  function addBook(book) {
    if (chosenIds().indexOf(String(book.ma_sach)) !== -1) { message.textContent = 'Sách này đã được chọn (mỗi đầu sách 1 cuốn).'; return; }
    if (chosenIds().length >= max) { message.textContent = 'Đã chọn tối đa ' + max + ' cuốn.'; return; }
    var li = document.createElement('li');
    li.className = 'book-picker__item is-new';
    var hidden = document.createElement('input');
    hidden.type = 'hidden'; hidden.name = 'ma_sach'; hidden.value = book.ma_sach;
    var title = document.createElement('span');
    title.className = 'book-picker__title';
    title.textContent = book.ten_sach;
    var remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'btn btn--small btn--danger-outline';
    remove.setAttribute('data-picker-remove', ''); remove.textContent = 'Bỏ';
    remove.setAttribute('aria-label', 'Bỏ ' + book.ten_sach);
    li.appendChild(hidden); li.appendChild(title); li.appendChild(remove);
    chosen.appendChild(li);
    message.textContent = 'Đã thêm "' + book.ten_sach + '".';
    refresh();
  }

  function render(books) {
    results.textContent = '';
    results.hidden = books.length === 0;
    if (!books.length && input.value.trim()) message.textContent = 'Không tìm thấy sách đang lưu hành phù hợp.';
    books.forEach(function (book) {
      var li = document.createElement('li');
      li.className = 'book-picker__result';
      var info = document.createElement('span');
      info.textContent = '#' + book.ma_sach + ' · ' + book.ten_sach + (book.ten_tac_gia ? ' — ' + book.ten_tac_gia : '') +
        ' (' + (book.so_luong_con > 0 ? 'còn ' + book.so_luong_con : 'hết sách') + ')';
      var pick = document.createElement('button');
      var already = chosenIds().indexOf(String(book.ma_sach)) !== -1;
      pick.type = 'button'; pick.className = 'btn btn--small btn--primary'; pick.textContent = already ? 'Đã chọn' : 'Chọn';
      pick.setAttribute('aria-label', (already ? 'Đã chọn ' : 'Chọn ') + book.ten_sach);
      pick.disabled = book.so_luong_con < 1 || already;
      pick.addEventListener('click', function () {
        addBook(book);
        if (chosenIds().indexOf(String(book.ma_sach)) !== -1) { pick.textContent = 'Đã chọn'; pick.disabled = true; pick.setAttribute('aria-label', 'Đã chọn ' + book.ten_sach); }
      });
      li.appendChild(info); li.appendChild(pick);
      results.appendChild(li);
    });
  }

  // autoPick: khi nhấn Enter và chỉ có đúng một sách còn trong kho thì chọn luôn (tiện cho máy quét mã vạch)
  function search(autoPick) {
    var q = input.value.trim();
    var id = ++requestId;
    if (!q) { render([]); message.textContent = ''; return; }
    fetch('/librarian/books/search?q=' + encodeURIComponent(q), { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
      .then(function (books) {
        if (id !== requestId) return;
        message.textContent = '';
        render(books);
        if (autoPick === true && books.length === 1 && books[0].so_luong_con > 0) addBook(books[0]);
      })
      .catch(function () { if (id === requestId) message.textContent = 'Không tìm được sách, vui lòng thử lại.'; });
  }

  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(search, 250); });
  // Enter trong ô tìm kiếm chỉ để tìm, không gửi form lập phiếu
  input.addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); clearTimeout(timer); search(true); } });
  chosen.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-picker-remove]');
    if (!btn) return;
    btn.closest('li').remove();
    message.textContent = '';
    refresh();
    if (input.value.trim()) search(); // làm mới kết quả để sách vừa bỏ chọn được chọn lại
  });
})();


// Tra độc giả khi lập phiếu mượn trực tiếp: hiện tên, hạn mức còn lại hoặc lý do không lập được.
// Khi độc giả không đủ điều kiện, khóa ô tìm sách và nút "Lập phiếu" (máy chủ vẫn kiểm tra lại khi gửi).
(function () {
  var input = document.querySelector('[data-reader-lookup]');
  var status = document.querySelector('[data-reader-status]');
  if (!input || !status) return;

  var submit = document.querySelector('[data-submit-guard]');
  var bookSearch = document.getElementById('book-search');
  var timer = null;
  var requestId = 0;

  var form = input.form;
  var lockSearch = document.querySelector('[data-lock-reason="search"]');
  var lockSubmit = document.querySelector('[data-lock-reason="submit"]');
  var readerReason = '';

  // Nút "Lập phiếu" chỉ bật khi độc giả hợp lệ và đã chọn ít nhất một sách; lý do hiện ngay cạnh điều khiển bị khóa
  function updateSubmit() {
    var count = document.querySelectorAll('[data-picker-chosen] input[name="ma_sach"]').length;
    var reason = readerReason || (count === 0 ? 'Chọn ít nhất một cuốn sách để lập phiếu.' : '');
    if (submit) {
      if (reason) submit.setAttribute('aria-disabled', 'true'); else submit.removeAttribute('aria-disabled');
    }
    if (lockSearch) { lockSearch.hidden = !readerReason; lockSearch.textContent = readerReason; }
    if (lockSubmit) { lockSubmit.hidden = !reason; lockSubmit.textContent = reason; lockSubmit.classList.toggle('hint--error', !!readerReason); }
  }
  document.addEventListener('picker:change', updateSubmit);
  if (form) form.addEventListener('submit', function (event) {
    if (submit && submit.getAttribute('aria-disabled') === 'true') { event.preventDefault(); if (lockSubmit) lockSubmit.focus(); }
  });

  function show(text, isProblem, link, isOk) {
    status.textContent = text;
    status.classList.toggle('hint--error', !!isProblem);
    status.classList.toggle('hint--ok', !!isOk);
    if (text) { status.classList.remove('is-updated'); void status.offsetWidth; status.classList.add('is-updated'); }
    if (link) {
      var a = document.createElement('a');
      a.href = link.href;
      a.textContent = link.label;
      status.appendChild(document.createTextNode(' '));
      status.appendChild(a);
    }
    if (isProblem) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    readerReason = isProblem ? text : '';
    if (bookSearch) bookSearch.disabled = !!isProblem;
    updateSubmit();
  }

  function loansLink(code, overdueOnly) {
    var href = '/librarian/loans?doc_gia=' + encodeURIComponent(code) +
      (overdueOnly ? '&trang_thai=' + encodeURIComponent('Quá hạn') : '');
    return { href: href, label: overdueOnly ? 'Xem phiếu quá hạn của độc giả' : 'Xem các phiếu của độc giả' };
  }

  function describe(r, code) {
    if (!r.found) return { text: 'Không tìm thấy độc giả có mã "' + code + '".', problem: true };
    if (r.trang_thai !== 'Hoạt động') return { text: r.ho_ten + ' đã ngừng hoạt động, không thể lập phiếu.', problem: true };
    if (r.qua_han) return { text: r.ho_ten + ' đang có phiếu quá hạn chưa trả, không thể lập phiếu mượn mới.', problem: true, link: loansLink(code, true) };
    var left = r.toi_da - r.dang_giu;
    if (left <= 0) return { text: r.ho_ten + ' đang mượn hoặc đang chờ ' + r.dang_giu + '/' + r.toi_da + ' cuốn, không thể mượn thêm.', problem: true, link: loansLink(code, false) };
    return { text: r.ho_ten + ' · đang mượn hoặc đang chờ ' + r.dang_giu + '/' + r.toi_da + ' cuốn, còn được mượn thêm ' + left + ' cuốn.', problem: false };
  }

  function lookup() {
    var code = input.value.trim();
    var id = ++requestId;
    if (!code) { show('', false); return; }
    fetch('/librarian/readers/lookup?code=' + encodeURIComponent(code), { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
      .then(function (r) { if (id !== requestId) return; var d = describe(r, code); show(d.text, d.problem, d.link, !d.problem); })
      .catch(function () { if (id === requestId) show('Không tra được độc giả, vui lòng thử lại.', false); });
  }

  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(lookup, 300); });
  input.addEventListener('blur', lookup);
  updateSubmit();
  if (input.value.trim()) lookup();
})();

// Hiện/ẩn mật khẩu: checkbox có data-toggle-password="id1 id2 ..." đổi type của các ô tương ứng
(function () {
  document.addEventListener('change', function (event) {
    var box = event.target;
    var ids = box && box.getAttribute && box.getAttribute('data-toggle-password');
    if (!ids) return;
    ids.split(' ').forEach(function (id) {
      var input = document.getElementById(id);
      if (input) input.type = box.checked ? 'text' : 'password';
    });
  });
})();

// Bộ lọc dạng cột bên trái trên màn hình rộng: <details data-open-on-desktop> tự mở khi >= 1180px
(function () {
  var panels = document.querySelectorAll('details[data-open-on-desktop]');
  if (!panels.length || !window.matchMedia) return;
  var wide = window.matchMedia('(min-width: 1180px)');
  function apply() {
    Array.prototype.forEach.call(panels, function (d) { if (wide.matches) d.open = true; });
  }
  apply();
  if (wide.addEventListener) wide.addEventListener('change', apply);
})();

// Khối lỗi của biểu mẫu (data-focus-on-load) nhận focus khi trang tải lại sau lỗi
(function () {
  var box = document.querySelector('[data-focus-on-load]');
  if (box) { box.focus(); }
})();
