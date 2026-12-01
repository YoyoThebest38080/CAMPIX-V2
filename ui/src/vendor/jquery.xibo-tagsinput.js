/*
 * jquery.xibo-tagsinput.js
 *
 * Remplacement minimal de bootstrap-tagsinput (abandonné, faille XSS
 * GHSA-v2jq-9475-r5g8 sans correctif). Reproduit uniquement la sous-partie
 * de l'API réellement utilisée par le CMS, avec le même contrat DOM :
 *   - div sœur .bootstrap-tagsinput avant l'élément d'origine (caché) ;
 *   - une span.tag.label.label-info par tag avec un bouton [data-role=remove] ;
 *   - l'élément d'origine porte la valeur : tags séparés par des virgules ;
 *   - événements jQuery beforeItemAdd / itemAdded / beforeItemRemove /
 *     itemRemoved / itemAddedOnInit, annulables via event.cancel ;
 *   - option typeaheadjs (corejs-typeahead, déjà dans le bundle vendor).
 *
 * Différences volontaires par rapport au plugin original :
 *   - insertion des libellés via textNode (textContent) : corrige la XSS ;
 *   - placeholder copié via .attr() et non par concaténation HTML ;
 *   - la méthode 'clear' (appelée dans xibo-datatables.js) existe et
 *     vide réellement le champ — elle était un no-op dans l'original ;
 *   - l'option historique `typeahead` (typeahead Bootstrap 2) n'est pas
 *     supportée : elle n'était utilisée par aucun formulaire du CMS.
 */
(function ($) {
  'use strict';

  var defaultOptions = {
    tagClass: function (item) {
      return 'label label-info';
    },
    itemValue: function (item) {
      return item ? item.toString() : item;
    },
    itemText: function (item) {
      return this.itemValue(item);
    },
    itemTitle: function (item) {
      return null;
    },
    freeInput: true,
    addOnBlur: true,
    maxTags: undefined,
    maxChars: undefined,
    maxInputLength: undefined,
    confirmKeys: [13, 44],
    delimiter: ',',
    delimiterRegex: null,
    cancelConfirmKeysOnEmpty: false,
    onTagExists: function (item, $tag) {
      $tag.hide().fadeIn();
    },
    trimValue: false,
    allowDuplicates: false,
  };

  function makeOptionItemFunction(options, key) {
    if (typeof options[key] !== 'function') {
      var propertyName = options[key];
      options[key] = function (item) {
        return item[propertyName];
      };
    }
  }

  function makeOptionFunction(options, key) {
    if (typeof options[key] !== 'function') {
      var value = options[key];
      options[key] = function () {
        return value;
      };
    }
  }

  function doGetCaretPosition(oField) {
    if (!oField || typeof oField.selectionStart !== 'number') {
      return 0;
    }
    return oField.selectionStart;
  }

  function keyCombinationInList(keyPressEvent, lookupList) {
    var found = false;
    $.each(lookupList, function (index, keyCombination) {
      if (
        typeof keyCombination === 'number' &&
        keyPressEvent.which === keyCombination
      ) {
        found = true;
        return false;
      }
      if (keyPressEvent.which === keyCombination.which) {
        var alt =
          !keyCombination.hasOwnProperty('altKey') ||
          keyPressEvent.altKey === keyCombination.altKey;
        var shift =
          !keyCombination.hasOwnProperty('shiftKey') ||
          keyPressEvent.shiftKey === keyCombination.shiftKey;
        var ctrl =
          !keyCombination.hasOwnProperty('ctrlKey') ||
          keyPressEvent.ctrlKey === keyCombination.ctrlKey;
        if (alt && shift && ctrl) {
          found = true;
          return false;
        }
      }
    });
    return found;
  }

  function TagsInput(element, options) {
    this.isInit = true;
    this.itemsArray = [];

    this.$element = $(element);
    this.$element.hide();

    this.isSelect = element.tagName === 'SELECT';
    this.multiple = this.isSelect && element.hasAttribute('multiple');
    this.objectItems = options && options.itemValue;
    this.placeholderText = element.hasAttribute('placeholder')
      ? this.$element.attr('placeholder')
      : '';
    this.inputSize = Math.max(1, this.placeholderText.length);

    this.$container = $('<div class="bootstrap-tagsinput"></div>');
    this.$input = $('<input type="text"/>');
    if (this.placeholderText) {
      // Insertion sûre : jamais construite par concaténation HTML.
      this.$input.attr('placeholder', this.placeholderText);
    }
    this.$input.appendTo(this.$container);

    this.$element.before(this.$container);

    this.build(options);
    this.isInit = false;
  }

  TagsInput.prototype = {
    constructor: TagsInput,

    add: function (item, dontPushVal, options) {
      var self = this;

      if (self.options.maxTags && self.itemsArray.length >= self.options.maxTags)
        return;

      if (item !== false && !item) return;

      if (typeof item === 'string' && self.options.trimValue) {
        item = $.trim(item);
      }

      if (typeof item === 'object' && !self.objectItems)
        throw "Can't add objects when itemValue option is not set";

      if (item.toString().match(/^\s*$/)) return;

      if (self.isSelect && !self.multiple && self.itemsArray.length > 0)
        self.remove(self.itemsArray[0]);

      if (typeof item === 'string' && this.$element[0].tagName === 'INPUT') {
        var delimiter = self.options.delimiterRegex
          ? self.options.delimiterRegex
          : self.options.delimiter;
        var items = item.split(delimiter);
        if (items.length > 1) {
          for (var i = 0; i < items.length; i++) {
            this.add(items[i], true);
          }
          if (!dontPushVal) self.pushVal();
          return;
        }
      }

      var itemValue = self.options.itemValue(item),
        itemText = self.options.itemText(item),
        tagClass = self.options.tagClass(item),
        itemTitle = self.options.itemTitle(item);

      var allowDuplicates =
        options && typeof options === 'object' && options.allowDuplicates
          ? true
          : self.options.allowDuplicates;

      var existing = $.grep(self.itemsArray, function (item) {
        return self.options.itemValue(item) === itemValue;
      })[0];
      if (existing && !allowDuplicates) {
        if (self.options.onTagExists) {
          var $existingTag = $('.tag', self.$container).filter(function () {
            return $(this).data('item') === existing;
          });
          self.options.onTagExists(item, $existingTag);
        }
        return;
      }

      // Option maxInputLength conservée pour compatibilité.
      if (
        self.options.maxInputLength &&
        self.items().toString().length + item.length + 1 >
          self.options.maxInputLength
      )
        return;

      var beforeItemAddEvent = $.Event('beforeItemAdd', {
        item: item,
        cancel: false,
        options: options,
      });
      self.$element.trigger(beforeItemAddEvent);
      if (beforeItemAddEvent.cancel) return;

      self.itemsArray.push(item);

      // Tag construit par le DOM : le libellé est inséré en textNode,
      // toute entrée utilisateur est donc inerte en HTML (correctif XSS).
      var $tag = $('<span></span>')
        .addClass('tag ' + tagClass)
        .text(itemText);
      if (itemTitle !== null) {
        $tag.attr('title', itemTitle);
      }
      $('<span data-role="remove"></span>').appendTo($tag);
      $tag.data('item', item);
      self.findInputWrapper().before($tag);
      $tag.after(' ');

      if (self.isSelect) {
        var optionExists =
          $(
            'option[value="' + encodeURIComponent(itemValue) + '"]',
            self.$element,
          ).length ||
          $('option[value="' + itemValue + '"]', self.$element).length;
        if (!optionExists) {
          var $option = $('<option selected></option>')
            .text(itemText)
            .data('item', item)
            .attr('value', itemValue);
          self.$element.append($option);
        }
      }

      if (!dontPushVal) self.pushVal();

      if (
        self.options.maxTags === self.itemsArray.length ||
        (self.options.maxInputLength &&
          self.items().toString().length === self.options.maxInputLength)
      )
        self.$container.addClass('bootstrap-tagsinput-max');

      // Typeahead : purge la valeur saisie pour qu'elle ne reste pas affichée.
      if ($('.typeahead, .twitter-typeahead', self.$container).length) {
        self.$input.typeahead('val', '');
      }

      if (this.isInit) {
        self.$element.trigger(
          $.Event('itemAddedOnInit', { item: item, options: options }),
        );
      } else {
        self.$element.trigger($.Event('itemAdded', { item: item, options: options }));
      }
    },

    remove: function (item, dontPushVal, options) {
      var self = this;

      if (self.objectItems) {
        if (typeof item === 'object')
          item = $.grep(self.itemsArray, function (other) {
            return self.options.itemValue(other) == self.options.itemValue(item);
          });
        else
          item = $.grep(self.itemsArray, function (other) {
            return self.options.itemValue(other) == item;
          });

        item = item[item.length - 1];
      }

      if (item) {
        var beforeItemRemoveEvent = $.Event('beforeItemRemove', {
          item: item,
          cancel: false,
          options: options,
        });
        self.$element.trigger(beforeItemRemoveEvent);
        if (beforeItemRemoveEvent.cancel) return;

        $('.tag', self.$container)
          .filter(function () {
            return $(this).data('item') === item;
          })
          .remove();
        $('option', self.$element)
          .filter(function () {
            return $(this).data('item') === item;
          })
          .remove();
        if ($.inArray(item, self.itemsArray) !== -1)
          self.itemsArray.splice($.inArray(item, self.itemsArray), 1);
      }

      if (!dontPushVal) self.pushVal();

      if (self.options.maxTags > self.itemsArray.length)
        self.$container.removeClass('bootstrap-tagsinput-max');

      self.$element.trigger($.Event('itemRemoved', { item: item, options: options }));
    },

    removeAll: function () {
      var self = this;

      $('.tag', self.$container).remove();
      $('option', self.$element).remove();

      while (self.itemsArray.length > 0) self.itemsArray.pop();

      self.pushVal();
    },

    // Alias appelé par xibo-datatables.js ('clear') : dans le plugin
    // original cette méthode n'existait pas et l'appel était un no-op.
    clear: function () {
      this.removeAll();
    },

    items: function () {
      return this.itemsArray;
    },

    pushVal: function () {
      var self = this;
      var val = $.map(self.items(), function (item) {
        return self.options.itemValue(item).toString();
      });

      self.$element.val(val).trigger('change');
    },

    build: function (options) {
      var self = this;

      self.options = $.extend({}, defaultOptions, options);
      if (self.objectItems) self.options.freeInput = false;

      makeOptionItemFunction(self.options, 'itemValue');
      makeOptionItemFunction(self.options, 'itemText');
      makeOptionFunction(self.options, 'tagClass');

      if (self.options.typeaheadjs) {
        var typeaheadConfig = null;
        var typeaheadDatasets = {};

        var typeaheadjs = self.options.typeaheadjs;
        if ($.isArray(typeaheadjs)) {
          typeaheadConfig = typeaheadjs[0];
          typeaheadDatasets = typeaheadjs[1];
        } else {
          typeaheadDatasets = typeaheadjs;
        }

        self.$input
          .typeahead(typeaheadConfig, typeaheadDatasets)
          .on(
            'typeahead:selected',
            $.proxy(function (obj, datum) {
              if (typeaheadDatasets.valueKey) self.add(datum[typeaheadDatasets.valueKey]);
              else self.add(datum);
              self.$input.typeahead('val', '');
            }, self),
          );
      }

      self.$container.on('click', $.proxy(function () {
        if (!self.$element.attr('disabled')) {
          self.$input.removeAttr('disabled');
        }
        self.$input.focus();
      }, self));

      if (self.options.addOnBlur && self.options.freeInput) {
        self.$input.on('focusout', $.proxy(function () {
          if ($('.typeahead, .twitter-typeahead', self.$container).length === 0) {
            self.add(self.$input.val());
            self.$input.val('');
          }
        }, self));
      }

      self.$container.on('keydown', 'input', $.proxy(function (event) {
        var $input = $(event.target),
          $inputWrapper = self.findInputWrapper();

        if (self.$element.attr('disabled')) {
          self.$input.attr('disabled', 'disabled');
          return;
        }

        switch (event.which) {
          // BACKSPACE
          case 8:
            if (doGetCaretPosition($input[0]) === 0) {
              var prev = $inputWrapper.prev();
              if (prev.length) {
                self.remove(prev.data('item'));
              }
            }
            break;

          // DELETE
          case 46:
            if (doGetCaretPosition($input[0]) === 0) {
              var next = $inputWrapper.next();
              if (next.length) {
                self.remove(next.data('item'));
              }
            }
            break;

          // LEFT ARROW
          case 37: {
            var $prevTag = $inputWrapper.prev();
            if ($input.val().length === 0 && $prevTag[0]) {
              $prevTag.before($inputWrapper);
              $input.focus();
            }
            break;
          }
          // RIGHT ARROW
          case 39: {
            var $nextTag = $inputWrapper.next();
            if ($input.val().length === 0 && $nextTag[0]) {
              $nextTag.after($inputWrapper);
              $input.focus();
            }
            break;
          }
          default:
            break;
        }

        $input.attr('size', Math.max(this.inputSize, $input.val().length));
      }, self));

      self.$container.on('keypress', 'input', $.proxy(function (event) {
        var $input = $(event.target);

        if (self.$element.attr('disabled')) {
          self.$input.attr('disabled', 'disabled');
          return;
        }

        var text = $input.val(),
          maxLengthReached =
            self.options.maxChars && text.length >= self.options.maxChars;
        if (
          self.options.freeInput &&
          (keyCombinationInList(event, self.options.confirmKeys) || maxLengthReached)
        ) {
          if (text.length !== 0) {
            self.add(maxLengthReached ? text.substr(0, self.options.maxChars) : text);
            $input.val('');
          }

          if (self.options.cancelConfirmKeysOnEmpty === false) {
            event.preventDefault();
          }
        }

        $input.attr('size', Math.max(this.inputSize, $input.val().length));
      }, self));

      // Bouton de suppression d'un tag
      self.$container.on('click', '[data-role=remove]', $.proxy(function (event) {
        if (self.$element.attr('disabled')) {
          return;
        }
        self.remove($(event.target).closest('.tag').data('item'));
      }, self));

      // Valeur existante de l'élément d'origine : un tag par entrée.
      if (self.options.itemValue === defaultOptions.itemValue) {
        if (self.$element[0].tagName === 'INPUT') {
          self.add(self.$element.val());
        } else {
          $('option', self.$element).each(function () {
            self.add($(this).attr('value'), true);
          });
        }
      }
    },

    destroy: function () {
      var self = this;

      self.$container.off('keypress', 'input');
      self.$container.off('click', '[data-role=remove]');
      self.$container.off('click');

      self.$container.remove();
      self.$element.removeData('tagsinput');
      self.$element.show();
    },

    focus: function () {
      this.$input.focus();
    },

    input: function () {
      return this.$input;
    },

    findInputWrapper: function () {
      var elt = this.$input[0],
        container = this.$container[0];
      while (elt && elt.parentNode !== container) elt = elt.parentNode;

      return $(elt);
    },
  };

  $.fn.tagsinput = function (arg1, arg2, arg3) {
    var results = [];

    this.each(function () {
      var tagsinput = $(this).data('tagsinput');
      if (!tagsinput) {
        tagsinput = new TagsInput(this, arg1);
        $(this).data('tagsinput', tagsinput);
        results.push(tagsinput);

        if (this.tagName === 'SELECT') {
          $('option', $(this)).attr('selected', 'selected');
        }
      } else if (!arg1 && !arg2) {
        results.push(tagsinput);
      } else if (tagsinput[arg1] !== undefined) {
        if (tagsinput[arg1].length === 3 && arg3 !== undefined) {
          var retVal = tagsinput[arg1](arg2, null, arg3);
        } else {
          var retVal = tagsinput[arg1](arg2);
        }
        if (retVal !== undefined) results.push(retVal);
      }
    });

    if (typeof arg1 == 'string') {
      return results.length > 1 ? results : results[0];
    } else {
      return results;
    }
  };

  $.fn.tagsinput.Constructor = TagsInput;

  // Auto-initialisation des éléments déclaratifs (input[data-role=tagsinput]).
  $(function () {
    $('input[data-role=tagsinput], select[multiple][data-role=tagsinput]').tagsinput();
  });
})(window.jQuery);
