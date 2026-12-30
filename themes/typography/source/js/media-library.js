(function () {
  'use strict';

  var cards = Array.prototype.slice.call(document.querySelectorAll('[data-media-target]'));
  var filters = Array.prototype.slice.call(document.querySelectorAll('[data-media-filter]'));
  var years = Array.prototype.slice.call(document.querySelectorAll('button[data-media-year]'));
  var groups = Array.prototype.slice.call(document.querySelectorAll('[data-media-group]'));
  var empty = document.querySelector('.media-filter-empty');
  if (!cards.length && !filters.length && !years.length) return;

  var statuses = Array.from(document.querySelectorAll('[data-game-status]'));
  var statusBar = document.querySelector('.media-statuses');
  var backlogCount = document.querySelector('[data-backlog-count]');
  var selectedType = 'all';
  var selectedYear = 'all';
  var selectedStatus = 'All';

  function updateVisible() {
    statusBar.hidden = selectedType !== 'game';
    var waiting = 0;
    cards.forEach(function (card) {
      var group = card.closest('[data-media-group]');
      var type = card.dataset.mediaType;
      var status = card.dataset.mediaStatus;
      var matchesYear = selectedYear === 'all' || group.dataset.mediaYear === selectedYear;
      if (matchesYear && type === 'backlog') waiting++;
      var matchesType = selectedType === 'all' ? type !== 'backlog' : type === selectedType;
      var matchesStatus = selectedType !== 'game' || selectedStatus === 'All'
        || status === selectedStatus || (selectedStatus === 'GameCompleted' && status === 'GamePerfect');
      card.hidden = !(matchesYear && matchesType && matchesStatus);
    });
    if (backlogCount) backlogCount.textContent = ' · ' + waiting;
    groups.forEach(function (group) {
      group.hidden = !group.querySelector('[data-media-target]:not([hidden])');
    });
    if (empty) empty.hidden = cards.some(function (card) { return !card.hidden; });
  }

  function activate(buttons, selected) {
    buttons.forEach(function (button) {
      var active = button === selected;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function bind(buttons, select) {
    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        activate(buttons, button);
        select(button.dataset);
        updateVisible();
      });
    });
  }

  bind(filters, function (data) {
    selectedType = data.mediaFilter;
    selectedStatus = 'All';
    activate(statuses, statuses[0]);
  });
  bind(years, function (data) { selectedYear = data.mediaYear; });
  bind(statuses, function (data) { selectedStatus = data.gameStatus; });
  updateVisible();

  cards.forEach(function (card) {
    var dialog = document.getElementById(card.getAttribute('data-media-target'));
    if (!dialog) return;
    var close = dialog.querySelector('.media-dialog-close');

    card.addEventListener('click', function () {
      dialog.showModal();
    });
    if (close) close.addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('cancel', function (event) {
      event.preventDefault();
      dialog.close();
    });
    dialog.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        dialog.close();
      }
    });
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', function () {
      card.focus();
    });
  });
}());
