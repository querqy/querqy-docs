var defaultSearchEngine = 'elasticsearch'
var searchEngine = defaultSearchEngine;


function setCookie(cname, cvalue) {
  document.cookie = cname + "=" + cvalue + ";path=/";
}

function getCookie(cname) {

  var name = cname + "=";
  var ca = document.cookie.split(';');
  for(var i = 0; i < ca.length; i++) {
    var c = ca[i];
    while (c.charAt(0) == ' ') {
      c = c.substring(1);
    }
    if (c.indexOf(name) == 0) {
      return c.substring(name.length, c.length);
    }
  }
  return "";

}

function applySearchEngine() {

  if (searchEngine == 'elasticsearch') {

    $('.elasticsearch').css('display', 'inline');
    $('.opensearch').css('display', 'none');
    $('.solr').css('display', 'none');
    $('.se-tab-elasticsearch').removeClass('se-tab-deselected')
    $('.se-tab-elasticsearch').addClass('se-tab-selected')
    $('.se-tab-opensearch').addClass('se-tab-deselected')
    $('.se-tab-opensearch').removeClass('se-tab-selected')
    $('.se-tab-solr').addClass('se-tab-deselected')
    $('.se-tab-solr').removeClass('se-tab-selected')

  } else if (searchEngine == 'opensearch') {

    $('.opensearch').css('display', 'inline');
    $('.elasticsearch').css('display', 'none');
    $('.solr').css('display', 'none');
    $('.se-tab-opensearch').removeClass('se-tab-deselected')
    $('.se-tab-opensearch').addClass('se-tab-selected')
    $('.se-tab-elasticsearch').addClass('se-tab-deselected')
    $('.se-tab-elasticsearch').removeClass('se-tab-selected')
    $('.se-tab-solr').addClass('se-tab-deselected')
    $('.se-tab-solr').removeClass('se-tab-selected')

  } else if (searchEngine == 'solr') {

    $('.solr').css('display', 'inline');
    $('.elasticsearch').css('display', 'none');
    $('.opensearch').css('display', 'none');
    $('.se-tab-elasticsearch').removeClass('se-tab-selected')
    $('.se-tab-elasticsearch').addClass('se-tab-deselected')
    $('.se-tab-opensearch').removeClass('se-tab-selected')
    $('.se-tab-opensearch').addClass('se-tab-deselected')
    $('.se-tab-solr').addClass('se-tab-selected')
    $('.se-tab-solr').removeClass('se-tab-deselected')

  }

}

function getTabEngine(label) {
  var engine = String(label).trim().toLowerCase()
  return (engine == 'elasticsearch' || engine == 'opensearch' || engine == 'solr') ? engine : null
}

// The group tab labels that represent a search engine, in order of preference.
// Tab sets that combine Elasticsearch and OpenSearch in one tab
// ('Elasticsearch/OpenSearch') have no tab with the label of the engine itself.
var COMBINED_TAB_LABEL = 'Elasticsearch/OpenSearch'
var ENGINE_TAB_LABELS = {
  'elasticsearch': ['Elasticsearch', COMBINED_TAB_LABEL],
  'opensearch': ['OpenSearch', COMBINED_TAB_LABEL],
  'solr': ['Solr']
}

// Like getTabEngine, but maps the combined tab to the currently selected engine
// if that is Elasticsearch or OpenSearch, and to Elasticsearch otherwise.
function getClickedTabEngine(label) {
  if (String(label).trim() == COMBINED_TAB_LABEL) {
    return (searchEngine == 'opensearch') ? 'opensearch' : 'elasticsearch'
  }
  return getTabEngine(label)
}

// sphinx-tabs only syncs tabs with the same label. Select the tab for the
// engine in every tab set, falling back to the combined tab.
function syncGroupTabs(engine) {
  var labels = ENGINE_TAB_LABELS[engine]
  if (!labels || typeof selectTab !== 'function' || typeof deselectTabList !== 'function') {
    return
  }
  $('[role="tablist"]').each(function() {
    var tabs = $(this).children('.sphinx-tabs-tab.group-tab')
    for (var i = 0; i < labels.length; i++) {
      var tab = tabs.filter(function() { return $(this).text().trim() == labels[i] }).get(0)
      if (tab) {
        if (tab.getAttribute('aria-selected') !== 'true') {
          deselectTabList(tab)
          selectTab(tab)
        }
        return
      }
    }
  })
}

function getSelectedTabEngine() {
  try {
    var name = window.sessionStorage.getItem('sphinx-tabs-last-selected')
    return name ? getTabEngine(atob(name)) : null
  } catch (e) {
    return null
  }
}

function changeSearchEngine(engine) {

  if (engine == 'solr') {
    setCookie('se', 'solr')
    searchEngine = 'solr'
  } else if (engine == 'elasticsearch') {
    setCookie('se', 'elasticsearch')
    searchEngine = 'elasticsearch'
  } else if (engine == 'opensearch') {
    setCookie('se', 'opensearch')
    searchEngine = 'opensearch'
  } else {
    searchEngine = defaultSearchEngine
  }

  applySearchEngine()

}


$( document ).ready(function() {
  var seCookie = getCookie('se')
  searchEngine = ((seCookie != 'elasticsearch') && (seCookie != 'opensearch') && (seCookie != 'solr'))
                ? defaultSearchEngine : seCookie



  var loc = window.location.href;
  var hash = loc.indexOf('#');

  if (hash > -1) {
    if (loc.indexOf('-solr', hash) > -1) {
      searchEngine = 'solr'
      setCookie('se', 'solr')

    } else if (loc.indexOf('-opensearch', hash) > -1) {
      searchEngine = 'opensearch'
      setCookie('se', 'opensearch')

    } else if (loc.indexOf('-elasticsearch', hash) > -1) {
      searchEngine = 'elasticsearch'
      setCookie('se', 'elasticsearch')
    }
  }

  // The sphinx-tabs group tabs (Elasticsearch/OpenSearch/Solr) are the source of truth
  // for the selected search engine. They remember their selection in the session storage
  // (base64-encoded tab label).
  var tabEngine = getSelectedTabEngine()
  searchEngine = tabEngine ? tabEngine : defaultSearchEngine

  applySearchEngine()
  syncGroupTabs(searchEngine)

});

// Keep the search engine specific text and the tab sets that have no tab with
// the clicked label in sync with the selected group tab
$(document).on('click', '.sphinx-tabs-tab.group-tab', function() {
  var engine = getClickedTabEngine($(this).text())
  if (engine) {
    changeSearchEngine(engine)

    // Keep the clicked tab set in place while tab sets above it change height
    var tabList = this.parentNode
    var positionBefore = tabList.getBoundingClientRect().top
    syncGroupTabs(engine)
    window.scrollTo(0, window.scrollY + tabList.getBoundingClientRect().top - positionBefore)

    // Remember the engine rather than the combined tab, so that a reload
    // restores Elasticsearch or OpenSearch tabs
    try {
      window.sessionStorage.setItem('sphinx-tabs-last-selected', btoa(ENGINE_TAB_LABELS[engine][0]))
    } catch (e) {
    }
  }
});

$(window).on('hashchange', function(e){
  var loc = window.location.href;
  var hash = loc.indexOf('#');

  if (hash > -1) {
    if (loc.indexOf('-solr', hash) > -1) {
      searchEngine = 'solr'
      setCookie('se', 'solr')

    } else if (loc.indexOf('-opensearch', hash) > -1) {
      searchEngine = 'opensearch'
      setCookie('se', 'opensearch')

    } else if (loc.indexOf('-elasticsearch', hash) > -1) {
      searchEngine = 'elasticsearch'
      setCookie('se', 'elasticsearch')
    } else {
      return;
    }

    applySearchEngine();
  }
});


function setESURL(url) {
  var html = $('.elasticsearch-version').html();
  var start = html.indexOf('https://');
  if (start > 0) {
    var end = html.indexOf('"', start);
    if (end > 0) {
      $('.elasticsearch-version').html(html.substring(0, start) + url + html.substring(end));
    }
  }
}

function setOSURL(url) {
  var html = $('.opensearch-version').html();
  var start = html.indexOf('https://');
  if (start > 0) {
    var end = html.indexOf('"', start);
    if (end > 0) {
      $('.opensearch-version').html(html.substring(0, start) + url + html.substring(end));
    }
  }
}
