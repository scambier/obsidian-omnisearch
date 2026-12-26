import { Notice, Platform } from 'obsidian'
import type OmnisearchPlugin from '../main'
import { getApi } from './api'
import { logVerbose } from './utils'

export type OmnisearchServer = ReturnType<typeof getServer>

export function getServer(plugin: OmnisearchPlugin) {
  if (Platform.isDesktop) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- We cannot await a dynamic import here
    const http = require('http') as typeof import('http')
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- We cannot await a dynamic import here
    const url = require('url') as typeof import('url')

    const api = getApi(plugin)
    const server = http.createServer(function (req, res) {
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, HEAD, POST, OPTIONS, PUT, PATCH, DELETE'
      )
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Access-Control-Allow-Headers, Origin, Authorization,Accept,x-client-id, X-Requested-With, Content-Type, Access-Control-Request-Method, Access-Control-Request-Headers, hypothesis-client-version'
      )
      res.setHeader('Access-Control-Allow-Credentials', 'true')

      try {
        if (req.url) {
          // parse URL
          const parsedUrl = url.parse(req.url, true)
          if (parsedUrl.pathname === '/search') {
            const q = parsedUrl.query.q as string
            api
              .search(q)
              .then(results => {
                res.statusCode = 200
                res.setHeader('Content-Type', 'application/json')
                res.end(JSON.stringify(results))
              })
              .catch(e => {
                res.statusCode = 500
                res.end(e)
              })
          } else {
            res.end()
          }
        }
      } catch (e) {
        res.statusCode = 500
        res.end(e)
      }
    })

    return {
      listen(port: string) {
        console.debug(`Omnisearch - Starting HTTP server on port ${port}`)
        server.listen(
          {
            port: parseInt(port),
            host: plugin.settings.DANGER_httpHost ?? 'localhost',
          },
          () => {
            console.warn(`Omnisearch - Started HTTP server on port ${port}`)
            if (
              plugin.settings.DANGER_httpHost &&
              plugin.settings.DANGER_httpHost !== 'localhost'
            ) {
              new Notice(
                `Omnisearch - Started non-localhost HTTP server at ${plugin.settings.DANGER_httpHost}:${port}`,
                120_000
              )
            } else if (plugin.settings.httpApiNotice) {
              new Notice(`Omnisearch - Started HTTP server on port ${port}`)
            }
          }
        )

        server.on('error', e => {
          console.error(e)
          new Notice(
            `Omnisearch - Cannot start HTTP server on ${port}. See console for more details.`
          )
        })
      },
      close() {
        server.close()
        logVerbose('Omnisearch - Terminated HTTP server')
        if (plugin.settings.httpApiEnabled && plugin.settings.httpApiNotice) {
          new Notice('Omnisearch - terminated HTTP server')
        }
      },
    }
  }
}

export default getServer
export type StaticServer = ReturnType<typeof getServer>
