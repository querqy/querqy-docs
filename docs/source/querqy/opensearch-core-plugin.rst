.. _querqy-opensearch-core-plugin:

=================================================================================
Amazon OpenSearch Service, the Querqy OpenSearch Core plugin and the config CLI
=================================================================================

.. note:: This page applies to **Querqy for OpenSearch plugin v2.0 or
   later**. See the :ref:`installation <querqy-installation>` section for the
   OpenSearch versions for which plugin v2.0 is available.

The full plugin and the Querqy OpenSearch Core plugin
=====================================================

Querqy for OpenSearch comes as two plugins:

:code:`opensearch-querqy-<version>.zip` - the full plugin
  The :code:`querqy` query, the rewriters, the search pipeline processors and
  the REST API for managing rewriters (:code:`/_plugins/_querqy/rewriter`).
  Install this plugin on a self-managed OpenSearch cluster.

:code:`opensearch-querqy-core-<version>.zip` - the Querqy OpenSearch Core plugin
  Everything that the full plugin offers, except the REST API for managing
  rewriter configurations. Install this plugin on Amazon OpenSearch Service,
  which doesn't allow plugins that add REST endpoints. You can also install it
  on any other OpenSearch cluster.

Both plugins have the same plugin name, so you can only install one of them on a
cluster. On this page, "core plugin" always refers to the Querqy OpenSearch
Core plugin, not to the Querqy core library that all Querqy plugins are built
on.

Querqy stores rewriter configurations in the OpenSearch index
:code:`opensearch-querqy-store`. With the full plugin, you write them through the
REST API. With the core plugin, you write them to the index using the
`config CLI`_, a command-line tool that also validates the configuration before
saving it. The rewriter configurations themselves are the same in both cases.

Even if you use the full plugin, you need the config CLI if you want to upload
:ref:`dictionaries for the Word Break Rewriter
<querqy-opensearch-word-break-dictionaries>`, as the REST API has no endpoint
for them. You only need such a dictionary if you use the Word Break Rewriter
in a search pipeline. With the :code:`querqy` query alone, the rewriter can
read its dictionary from an index field (:code:`dictionaryField`).

Installing Querqy on Amazon OpenSearch Service
==============================================

Amazon OpenSearch Service supports Querqy as a `custom plugin
<https://docs.aws.amazon.com/opensearch-service/latest/developerguide/custom-plugins.html>`__:

#. Download the core plugin zip for the OpenSearch version of your domain (see
   :ref:`installation <querqy-installation>`).
#. Import the zip file as a package and associate it with your domain, as
   described in the AWS documentation linked above.
#. Download the `config CLI`_ and save your rewriters with it.

You can then use Querqy in your search requests, both as a
:ref:`query builder <querqy-making-queries>` and in a
:ref:`search pipeline <querqy-opensearch-search-pipeline>`.

.. _querqy-opensearch-config-cli:

Config CLI
==========

The config CLI is a Java command-line tool for managing rewriters and
dictionaries without the REST API. It needs Java 21 or later. Download
:code:`opensearch-querqy-config-cli-<version>.jar` from the `GitHub releases
<https://github.com/querqy/querqy-opensearch/releases>`__ of Querqy for
OpenSearch. Use the version of the CLI that matches your plugin version.

Run the tool with an action and its options:

.. code-block:: shell

  java -jar opensearch-querqy-config-cli-<version>.jar <action> --url https://<host>:<port> [options]

JVM options, such as a trust store or a proxy, go before :code:`-jar`, for
example :code:`java -Djavax.net.ssl.trustStore=... -jar ...`.

Managing rewriters
------------------

The following example saves a rewriter with the ID :code:`common_rules`:

.. code-block:: shell

  java -jar opensearch-querqy-config-cli-<version>.jar put \
    --url https://<host>:<port> \
    --id common_rules \
    --config-file ./common_rules.json

The file :code:`common_rules.json` contains the rewriter definition, which is
the same JSON document that you would send in the body of a REST API request
(see :ref:`configuring-and-applying-a-rewriter`):

.. code-block:: JSON

  {
    "class": "querqy.opensearch.rewriter.SimpleCommonRulesRewriterFactory",
    "config": {
      "rules": "notebook =>\nSYNONYM: laptop"
    }
  }

The ID that you pass in :code:`--id` is the name by which you reference the
rewriter in the :code:`rewriters` list of a :code:`querqy` query.

:code:`put` validates the configuration before saving it, using the same checks
as the REST API. It also creates the :code:`opensearch-querqy-store` index if it
doesn't exist yet. To update a rewriter, run :code:`put` again with the same ID.

The CLI supports the following actions for rewriters:

put
  Validates and saves a rewriter. Requires :code:`--id` and
  :code:`--config-file`.

  Options:

  * :code:`--validate-only` - only validate the configuration, don't save
    it. :code:`--url` is not needed in this case.
  * :code:`--revision <tag>` - save an optional revision tag with the
    rewriter
  * :code:`--replicas <n>` - the number of replicas for the
    :code:`opensearch-querqy-store` index if it has to be created. Default:
    ``1``
  * :code:`--dictionary-file <file>` - upload a Word Break dictionary
    together with the rewriter (see
    :ref:`querqy-opensearch-word-break-dictionaries`)

get
  Prints a rewriter definition as JSON. Requires :code:`--id`.

list
  Lists all rewriters, without their configuration.

delete
  Deletes a rewriter. Requires :code:`--id`.

The actions :code:`put-dictionary` and :code:`delete-dictionary` are described
in :ref:`querqy-opensearch-word-break-dictionaries`.

Authentication
--------------

All actions accept these options for connecting to OpenSearch:

:code:`--username <user> --password <password>`
  HTTP Basic authentication, for example for users of the OpenSearch Security
  plugin's internal user database.

:code:`--sigv4`
  Sign requests with AWS Signature Version 4, for Amazon OpenSearch Service
  domains and OpenSearch Serverless collections that use IAM for access
  control. You can't combine it with :code:`--username`/:code:`--password`.

  The CLI takes the AWS credentials from the AWS SDK's default credentials
  provider chain: the environment variables :code:`AWS_ACCESS_KEY_ID` and
  :code:`AWS_SECRET_ACCESS_KEY` (plus :code:`AWS_SESSION_TOKEN` for temporary
  credentials), a profile in :code:`~/.aws/credentials`, or the instance role
  on EC2, ECS and EKS. The following options require :code:`--sigv4`:

  * :code:`--aws-profile <name>` - use this profile from the AWS credentials
    file. Without it, the :code:`AWS_PROFILE` environment variable or the default
    profile is used.
  * :code:`--aws-region <region>` - the AWS region of the domain. Default: the
    :code:`AWS_REGION` environment variable or the region of the profile
  * :code:`--aws-service <es|aoss>` - :code:`es` for Amazon OpenSearch Service
    domains, :code:`aoss` for OpenSearch Serverless. Default: ``es``

:code:`--insecure`
  Skip the verification of TLS certificates and host names. Only use this for
  testing.

For example, to list the rewriters of an Amazon OpenSearch Service domain:

.. code-block:: shell

  java -jar opensearch-querqy-config-cli-<version>.jar list \
    --url https://<domain-endpoint> \
    --sigv4 --aws-profile my-profile --aws-region eu-central-1

The user or IAM role needs permission to create, read and write the
:code:`opensearch-querqy-store` index. If you use fine-grained access control,
grant the permissions for this index to the role that is mapped to the user or
IAM role.

.. _querqy-opensearch-word-break-dictionaries:

Word Break dictionaries
=======================

The :ref:`Word Break Rewriter <querqy-rewriters-word-break>` normally reads its
dictionary from a field in the index (:code:`dictionaryField`). Alternatively,
you can upload a dictionary file to :code:`opensearch-querqy-store` and
reference it by its ID in the rewriter configuration (:code:`dictionaryId`).
You need a dictionary file if you use the Word Break Rewriter in a
:ref:`search pipeline <querqy-opensearch-search-pipeline>`. You can also use it
with the query builder.

Dictionary formats
------------------

A dictionary is a tab-separated text file with one term per row. There are two
formats:

:code:`tsv_df`
  Two columns: the term and its document frequency (:code:`term<TAB>docFreq`).
  This format doesn't support :code:`decompound.verifyCollation`.

:code:`tsv_df_cooc`
  Three columns: the term, its document frequency and a Bloom filter in
  hexadecimal notation that encodes which other terms appear in the same
  documents (:code:`term<TAB>docFreq<TAB>bloomHex`). This format is required if
  you set :code:`decompound.verifyCollation` to :code:`true`.

Creating a dictionary
---------------------

The `querqy-corpus-tool <https://github.com/querqy/querqy-corpus-tool>`__
creates dictionaries in the :code:`tsv_df_cooc` format. It reads documents from
CSV, TSV or JSON files (for example, an export of your index), analyzes the text
of the fields that you select and writes the dictionary to
:code:`corpus.tsv`. Download :code:`querqy-corpus-tool-<version>.jar` from its
`GitHub releases <https://github.com/querqy/querqy-corpus-tool/releases>`__ and
run it with Java 21 or later:

.. code-block:: shell

  java -jar querqy-corpus-tool-<version>.jar \
    --input products.json \
    --fields title,category \
    --output ./out

The tool writes two files to the output directory:

* :code:`corpus.tsv` - the dictionary
* :code:`analysis.json` - information about the dictionary. You need two of its
  values when you upload the dictionary: :code:`bloomFilter.hashFunctions` and
  :code:`analysis.documentCount`.

Select the fields from which the dictionary should be built in the same way as
you would select the fields for a :code:`dictionaryField`: high-quality
content fields such as title, product type and category. The tool
splits the text at whitespace and punctuation and lowercases it, but doesn't
apply stemming. Set :code:`lowerCaseInput` to :code:`true` in the rewriter
configuration so that query terms match the dictionary terms.

See the `README of the querqy-corpus-tool
<https://github.com/querqy/querqy-corpus-tool#readme>`__ for all options, for
example for stop words and for the size of the Bloom filter.

Uploading a dictionary
----------------------

Upload the dictionary with the :code:`put-dictionary` action:

.. code-block:: shell

  java -jar opensearch-querqy-config-cli-<version>.jar put-dictionary \
    --url https://<host>:<port> \
    --dictionary-id product-terms \
    --dictionary-file ./out/corpus.tsv \
    --dictionary-format tsv_df_cooc \
    --dictionary-hash-functions <bloomFilter.hashFunctions from analysis.json> \
    --dictionary-num-docs <analysis.documentCount from analysis.json>

:code:`put-dictionary` takes these options:

:code:`--dictionary-id <id>`
  The ID under which the dictionary is saved. Required.

:code:`--dictionary-file <file>`
  The dictionary file. Required.

:code:`--dictionary-format <tsv_df|tsv_df_cooc>`
  The format of the dictionary file. Default: ``tsv_df``

:code:`--dictionary-hash-functions <n>`
  The number of hash functions with which the Bloom filters were built.
  Required for :code:`tsv_df_cooc`.

:code:`--dictionary-num-docs <n>`
  The number of documents from which the document frequencies were counted. It
  is used to normalize the scores of the word break suggestions. If you omit it,
  an estimate is used.

The CLI validates the dictionary file before uploading it. Then reference the
dictionary in the rewriter configuration using :code:`dictionaryId` instead of
:code:`dictionaryField`:

.. code-block:: JSON

  {
    "class": "querqy.opensearch.rewriter.WordBreakCompoundRewriterFactory",
    "config": {
      "dictionaryId": "product-terms",
      "lowerCaseInput": true,
      "decompound": {
        "maxExpansions": 5,
        "verifyCollation": true
      }
    }
  }

When you save this rewriter with :code:`put`, the CLI checks that the
dictionary exists. You can also upload the dictionary and the rewriter in one
step by adding the :code:`--dictionary-file` option (and
:code:`--dictionary-format`, :code:`--dictionary-hash-functions` and
:code:`--dictionary-num-docs` as needed) to the :code:`put` action. The
dictionary is then saved under the :code:`dictionaryId` from the rewriter
configuration.

Updating and deleting a dictionary
----------------------------------

To update a dictionary, run :code:`put-dictionary` again with the same ID. The
rewriters that use the dictionary pick up the new version automatically (see
:ref:`querqy-opensearch-config-changes`). If you need to keep the old version,
save the new version under a different ID and change the :code:`dictionaryId`
in the rewriter configuration.

To delete a dictionary, use the :code:`delete-dictionary` action:

.. code-block:: shell

  java -jar opensearch-querqy-config-cli-<version>.jar delete-dictionary \
    --url https://<host>:<port> \
    --dictionary-id product-terms

The CLI refuses to delete a dictionary that is still referenced by a rewriter,
and lists those rewriters. Add :code:`--force` to delete it anyway. Note that a
rewriter that still references a deleted dictionary fails the next time it is
loaded.

.. _querqy-opensearch-config-changes:

When changes become visible
===========================

With the full plugin, a rewriter that you save or delete through the REST API
is reloaded on all nodes immediately.

Without the REST API, there is no way to tell the nodes about a change, so each
node checks for changes in the background:

* A changed rewriter configuration is picked up on each node within about
  :code:`querqy.caches.rewriter.refresh_after_write` (default: 30 seconds). This
  also applies to rewriters that you delete with the config CLI.
* A changed dictionary is picked up within
  :code:`querqy.caches.rewriter.sweep_interval` (default: 5 minutes), which is
  the interval in which each node checks all cached rewriters and dictionaries.
  This also applies to the full plugin, as the REST API has no endpoint for
  dictionaries.

These are node settings. On Amazon OpenSearch Service, you can't change them,
so the defaults apply.

.. _querqy-opensearch-refresh-config:

Reloading rewriters per request (:code:`refresh_config`)
--------------------------------------------------------

If you want to see the effect of a change in the very next search request, for
example while you test rules, you can make the :code:`querqy` query reload the
rewriter configuration using the :code:`refresh_config` parameter:

.. code-block:: JSON
  :linenos:
  :emphasize-lines: 9

  {
    "query": {
      "querqy": {
        "matching_query": {
          "query": "notebook"
        },
        "query_fields": ["title^3.0", "brand^2.1", "shortSummary"],
        "rewriters": ["common_rules"],
        "refresh_config": "check"
      }
    }
  }

refresh_config
  ``no``
    Use the cached rewriter. If it is due for a refresh, it is refreshed in the
    background.
  ``check``
    Check whether the configuration (or dictionary) has changed and reload it if
    it has.
  ``force``
    Always reload the rewriter.

  Default: ``no``

You can also set :code:`refresh_config` for a single rewriter. It overrides the
value of the query:

.. code-block:: JSON

  "rewriters": [
    { "name": "common_rules", "refresh_config": "force" },
    "word_break"
  ]

.. warning:: :code:`check` and :code:`force` read from the
  :code:`opensearch-querqy-store` index in every request, and with the query
  builder they do so on every shard of the searched index. Don't use them for
  production traffic.

The rewriter index
==================

Querqy stores rewriters and dictionaries in the index
:code:`opensearch-querqy-store`. The config CLI creates the index with one
shard and one replica (see :code:`--replicas`). The full plugin creates it with
the number of replicas from the node setting :code:`querqy.store.replicas`
(default: ``1``).

You can also write a rewriter configuration to this index directly, without the
config CLI. The index doesn't validate what you write, so an invalid
configuration only fails when a search request uses it. Validate it with
:code:`put --validate-only` first. The `README of Querqy for OpenSearch
<https://github.com/querqy/querqy-opensearch#example-writing-a-rewriter-config-document-directly>`__
describes the document format.

.. _querqy-opensearch-upgrading-to-2:

Upgrading to Querqy for OpenSearch plugin v2.0
===============================================

Querqy for OpenSearch plugin v2.0 stores rewriters in a new index,
:code:`opensearch-querqy-store`. Up to plugin v1.x, they were stored in
:code:`.opensearch-querqy`. The rewriters are not migrated. After upgrading:

#. Save all rewriters again, using the REST API or the config CLI.
#. Delete the old :code:`.opensearch-querqy` index. As long as it exists, the
   plugin and the config CLI log a warning.
#. If you restrict index access, for example with fine-grained access control,
   grant access to :code:`opensearch-querqy-store` instead of
   :code:`.opensearch-querqy`.
