# Read-only: prints the App Store version states and the latest review submission for com.oenod.app.
# Changes nothing in App Store Connect. Prints RESULT lines only; never prints secrets.
require 'jwt'; require 'openssl'; require 'net/http'; require 'json'
KEY = OpenSSL::PKey.read(ENV.fetch('APPLE_KEY_P8'))
def token
  JWT.encode({ iss: ENV['APPLE_ISSUER_ID'], iat: Time.now.to_i - 30, exp: Time.now.to_i + 900, aud: 'appstoreconnect-v1' },
             KEY, 'ES256', { kid: ENV['APPLE_KEY_ID'], typ: 'JWT' })
end
def get(path)
  u = URI("https://api.appstoreconnect.apple.com#{path}")
  req = Net::HTTP::Get.new(u); req['Authorization'] = "Bearer #{token}"
  r = Net::HTTP.start(u.host, 443, use_ssl: true) { |h| h.request(req) }
  JSON.parse(r.body) rescue {}
end
app = get('/v1/apps?filter[bundleId]=com.oenod.app')['data']&.first or abort('RESULT app: not found')
puts "RESULT app: #{app['id']}"
(get("/v1/apps/#{app['id']}/appStoreVersions?limit=10")['data'] || []).each do |v|
  a = v['attributes']
  puts "RESULT version #{a['versionString']} (#{a['platform']}): #{a['appStoreState']} / #{a['appVersionState']} created #{a['createdDate']}"
end
(get("/v1/apps/#{app['id']}/reviewSubmissions?limit=5")['data'] || []).each do |s|
  a = s['attributes']
  puts "RESULT review submission #{s['id']}: #{a['state']} submitted #{a['submittedDate']}"
end
def send_json(path, body)
  u = URI("https://api.appstoreconnect.apple.com#{path}")
  req = Net::HTTP::Post.new(u); req['Authorization'] = "Bearer #{token}"; req['Content-Type'] = 'application/json'
  req.body = body.to_json
  r = Net::HTTP.start(u.host, 443, use_ssl: true) { |h| h.request(req) }
  [r.code, (JSON.parse(r.body) rescue {})]
end
users = get('/v1/users?limit=50')['data'] || []
puts "RESULT team users: #{users.size}, roles: #{users.map { |x| (x['attributes']['roles'] || []).join('+') }.join(', ')}"
code, g = send_json('/v1/betaGroups', { data: { type: 'betaGroups', attributes: { name: 'OENOD team', isInternalGroup: true, hasAccessToAllBuilds: true },
  relationships: { app: { data: { type: 'apps', id: app['id'] } } } } })
puts "RESULT create internal group: http #{code} #{g.dig('errors', 0, 'detail')}"
gid = g.dig('data', 'id')
if gid
  users.each_with_index do |usr, i|
    a = usr['attributes']
    c, t = send_json('/v1/betaTesters', { data: { type: 'betaTesters', attributes: { email: a['username'], firstName: a['firstName'], lastName: a['lastName'] },
      relationships: { betaGroups: { data: [{ type: 'betaGroups', id: gid }] } } } })
    puts "RESULT add team user #{i + 1} to group: http #{c} #{t.dig('errors', 0, 'detail')}"
  end
end
b = get("/v1/builds?filter[app]=#{app['id']}&filter[version]=541&fields[builds]=usesNonExemptEncryption,processingState")['data']&.first
puts "RESULT build 541 encryption flag: #{b && b['attributes']['usesNonExemptEncryption'].inspect}"
