.. _querqy-opensearch-search-pipeline:

=========================================
Querqy in an OpenSearch search pipeline
=========================================

.. note:: This page applies to **Querqy for OpenSearch plugin v2.0 or
   later**. See the :ref:`installation <querqy-installation>` section for the
   OpenSearch versions for which plugin v2.0 is available.

Querqy for OpenSearch can be used in two ways:

* As a **query builder**: the :code:`querqy` query is part of the search
  request, and every shard rewrites the query on its own. This is how Querqy
  has always worked, and it is what most of this documentation shows.
* In a **search pipeline**: Querqy runs as a processor in an `OpenSearch search
  pipeline <https://docs.opensearch.org/latest/search-plugins/search-pipelines/index/>`__.
  The query is rewritten once, on the coordinating node, before the request is
  sent to the shards. A response processor can add information to the search
  response.

You use the same :code:`querqy` query in both cases, and the rewriter
configurations are the same too. Only the Word Break Rewriter needs a change:
in a search pipeline, it has to load its dictionary from a :ref:`dictionary
file <querqy-opensearch-word-break-dictionaries>` instead of an index field.

Running Querqy in a search pipeline gives you the following extra features:

* :ref:`DECORATE rules <querqy-rewriters-common-rules-decorate>` of the Common
  Rules Rewriter. Their values are returned in the search response.
* Information about the rewriters and rules that were applied to the query is
  returned in the search response, so you don't have to collect it from the
  Log4j logs.
* Query-dependent filters apply to all legs of a hybrid query, including the
  vector (k-NN/neural) search leg. With the query builder, they only apply to the
  lexical leg in which the :code:`querqy` query is placed.

Setting up the search pipeline
==============================

Create a search pipeline with a :code:`querqy_rewrite` request processor and,
optionally, a :code:`querqy_rewrite` response processor:

:code:`PUT /_search/pipeline/querqy_pipeline`

.. code-block:: JSON
  :linenos:

  {
    "request_processors": [
      { "querqy_rewrite": {} }
    ],
    "response_processors": [
      {
        "querqy_rewrite": {
          "info_logging": {
            "type": "detail"
          }
        }
      }
    ]
  }

The request processor (line #3) is required. It finds every :code:`querqy`
query in the search request, also inside :code:`bool`, :code:`hybrid` and other
compound queries, and rewrites it.

The response processor (lines #5-13) is only needed if you want to use DECORATE
rules or get the applied rules in the response. You can omit
:code:`info_logging` (lines #7-9) if you don't need to know which rules were
applied.

Reference the pipeline in your search requests using the
:code:`search_pipeline` URL parameter:

:code:`GET /my-index/_search?search_pipeline=querqy_pipeline`

.. code-block:: JSON
  :linenos:

  {
    "query": {
      "querqy": {
        "matching_query": {
          "query": "notebook"
        },
        "query_fields": ["title^3.0", "brand^2.1", "shortSummary"],
        "rewriters": ["common_rules"]
      }
    }
  }

Only the URL changes. The request body is the same as when you use Querqy as a
query builder. You can also make the pipeline the default for an index by
setting :code:`index.search.default_pipeline` in the index settings. Then you
don't need the URL parameter.

Processor options
-----------------

Request processor
~~~~~~~~~~~~~~~~~

ignore_missing
  What happens if the search request doesn't contain a :code:`querqy` query.
  If :code:`false`, the request fails. If :code:`true`, the request is passed
  on unchanged. Set this to :code:`true` if you use the pipeline as an index's
  default pipeline and not all requests to that index use Querqy.

  Default: ``false``

Response processor
~~~~~~~~~~~~~~~~~~

info_logging.type
  Which information about the applied rewriters is added to the response:

  * ``detail`` - the rewriters that changed the query, with the rules and
    instructions that they applied
  * ``rewriter_id`` - only the IDs of the rewriters that changed the query
  * ``none`` - no information about the rewriters

  The value is case-insensitive. A :code:`querqy` query can set its own
  :code:`info_logging.type` (see :ref:`logging-per-request`), which overrides
  the pipeline's value for this query. It only affects the response, not
  :ref:`logging to Log4j <querqy-opensearch-pipeline-log4j>`.

  Default: ``none``

The response
============

If the response processor is configured, the search response contains an
:code:`ext.querqy` object. Let's assume the :code:`common_rules` rewriter
contains this rule:

.. code-block:: Text
  :linenos:

  notebook =>
    SYNONYM: laptop
    DECORATE: on-sale
    DECORATE(banner): free-shipping
    @_log: "notebook: laptop synonym and promotions"

With the pipeline above, the search for 'notebook' returns:

.. code-block:: JSON
  :linenos:

  {
    "hits": {
      "...": "..."
    },
    "ext": {
      "querqy": {
        "rewriteChain": [
          {
            "rewriterId": "common_rules",
            "actions": [
              {
                "message": "notebook: laptop synonym and promotions",
                "match": {
                  "term": "notebook",
                  "type": "exact"
                },
                "instructions": [
                  {
                    "type": "synonym",
                    "param": null,
                    "value": "laptop"
                  },
                  {
                    "type": "decorate",
                    "param": null,
                    "value": "on-sale"
                  },
                  {
                    "type": "decorate",
                    "param": "banner",
                    "value": "free-shipping"
                  }
                ]
              }
            ]
          }
        ],
        "decorations": [
          "on-sale"
        ],
        "decorationsByKey": {
          "banner": [ "free-shipping" ]
        }
      }
    }
  }

rewriteChain
  The rewriters that changed the query, in the order in which they were
  applied. With ``"type": "detail"``, each rewriter lists the rules that it
  applied (:code:`actions`). For the Common Rules Rewriter, the
  :code:`message` of an action is the value of the rule's :code:`@_log`
  property. If the rule doesn't set :code:`@_log`, the value of the
  :code:`@_id` property is used, or an ID generated from the rule input (see
  :ref:`Using properties for info logging
  <querqy-rewriters-common-rules-properties-info-logging>`). With
  ``"type": "rewriter_id"``, the list only contains the rewriter IDs, and
  :code:`actions` is empty.

  Returned only if info logging is enabled.

decorations
  The values of all :code:`DECORATE` instructions without a key.

decorationsByKey
  The values of all keyed :code:`DECORATE` instructions, such as
  :code:`DECORATE(banner)`, grouped by key.

:code:`decorations` and :code:`decorationsByKey` are returned whenever a
DECORATE rule matched, whether or not info logging is enabled. If the request
contains more than one :code:`querqy` query, the information from all of them
is combined. If there is nothing to report, the response has no
:code:`ext.querqy` object.

.. _querqy-opensearch-pipeline-log4j:

Logging to Log4j
================

Info logging to Log4j works in a search pipeline, too, with the same settings
as with the query builder (see :ref:`Info Logging <info-logging>`): the
rewriter's :code:`info_logging.sinks` contains :code:`log4j`, and the
:code:`querqy` query sets :code:`info_logging.type` and, optionally, an
:code:`id`. The log message is the same. It is written once per request, on the
coordinating node, rather than once per shard.

Logging to Log4j is independent of the :code:`ext.querqy` output in the
response. The response processor's :code:`info_logging.type` only sets the
default for the response and doesn't turn on logging to Log4j, and a pipeline
without a response processor still logs to Log4j. If the query sets
:code:`info_logging`, you get both outputs. The :code:`ext.querqy` output
doesn't need a sink in the rewriter definition.

Hybrid search
=============

In a `hybrid query <https://docs.opensearch.org/latest/query-dsl/compound/hybrid/>`__,
the :code:`querqy` query is one of several sub-queries. When Querqy runs as a
query builder, the filters that it creates only apply to the :code:`querqy`
sub-query. When Querqy runs in a search pipeline, the filters are added to all
sub-queries, including the neural or k-NN query.

Hybrid search needs a normalization processor in the same pipeline:

:code:`PUT /_search/pipeline/querqy_hybrid_pipeline`

.. code-block:: JSON
  :linenos:

  {
    "request_processors": [
      { "querqy_rewrite": {} }
    ],
    "phase_results_processors": [
      {
        "normalization-processor": {
          "normalization": { "technique": "min_max" },
          "combination": { "technique": "arithmetic_mean" }
        }
      }
    ],
    "response_processors": [
      { "querqy_rewrite": {} }
    ]
  }

Let's assume the :code:`common_rules` rewriter contains a filter rule:

.. code-block:: Text

  notebook =>
    FILTER: * {"term": {"category": "laptops"}}

The filter is then applied to both the lexical and the neural leg of this
query:

:code:`GET /my-index/_search?search_pipeline=querqy_hybrid_pipeline`

.. code-block:: JSON
  :linenos:

  {
    "query": {
      "hybrid": {
        "queries": [
          {
            "querqy": {
              "matching_query": {
                "query": "notebook"
              },
              "query_fields": ["title^3.0", "brand^2.1", "shortSummary"],
              "rewriters": ["common_rules"]
            }
          },
          {
            "neural": {
              "title_embedding": {
                "query_text": "notebook",
                "model_id": "<model ID>",
                "k": 100
              }
            }
          }
        ]
      }
    }
  }

Limitations
===========

* The :ref:`Word Break Rewriter <querqy-rewriters-word-break>` can't read its
  dictionary from an index field (:code:`dictionaryField`) in a search
  pipeline, because the pipeline has no access to the shards. A search request
  that uses such a rewriter in the pipeline fails. Load the dictionary from a
  file and reference it with :code:`dictionaryId` instead (see
  :ref:`querqy-opensearch-word-break-dictionaries`).
* Querqy only rewrites :code:`querqy` queries. Other queries in the request,
  such as the :code:`neural` query above, get Querqy's filters, but their query
  text is not rewritten.
