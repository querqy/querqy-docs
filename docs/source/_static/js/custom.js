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

});

// Keep the search engine specific text in sync with the selected group tab
$(document).on('click', '.sphinx-tabs-tab.group-tab', function() {
  var engine = getTabEngine($(this).text())
  if (engine) {
    changeSearchEngine(engine)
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
