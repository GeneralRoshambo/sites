(function () {
  "use strict";

  var site = window.SITE || {};

  if (site.name) {
    var named = document.querySelectorAll("[data-site-name]");
    for (var i = 0; i < named.length; i++) {
      named[i].textContent = site.name;
    }
    document.title = site.name + ". Sales, not marketing";
  }

  var form = document.querySelector(".form");
  if (!form) return;

  var keyPromise = null;

  function getKey() {
    if (!keyPromise) {
      keyPromise = fetch("/api/form-key", { headers: { Accept: "application/json" } })
        .then(function (r) {
          if (!r.ok) throw new Error("no key");
          return r.json();
        })
        .then(function (data) {
          return data.token;
        })
        .catch(function () {
          return "";
        });
    }
    return keyPromise;
  }

  function showNote(text, live) {
    var note = form.querySelector(".form-note");
    if (!note) return;
    note.textContent = text;
    note.className = live ? "form-note is-live" : "form-note";
  }

  function replaceWith(html) {
    document.open();
    document.write(html);
    document.close();
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    var button = form.querySelector("button[type='submit']");
    if (button) {
      button.disabled = true;
      button.textContent = "Sending";
    }
    showNote("Sending your note.", true);

    getKey()
      .then(function (key) {
        var body = new URLSearchParams();
        var data = new FormData(form);
        data.forEach(function (value, name) {
          body.append(name, value);
        });
        return fetch(form.action, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "X-Form-Key": key
          },
          body: body.toString()
        });
      })
      .then(function (response) {
        return response.text().then(function (html) {
          if (response.ok) {
            replaceWith(html);
            return;
          }
          showNote("That did not send. Try again, or write to the email in the footer.", true);
          if (button) {
            button.disabled = false;
            button.textContent = "Send";
          }
        });
      })
      .catch(function () {
        showNote("That did not send. Try again, or write to the email in the footer.", true);
        if (button) {
          button.disabled = false;
          button.textContent = "Send";
        }
      });
  });
})();
