# Run after `npx cap add ios && npx cap sync ios` from frontend.
# Uses Xcodeproj to add Swift sources to the generated app target, idempotently.
require 'xcodeproj'
require 'fileutils'
require 'uri'
origin = ENV.fetch('SQUAWK_APP_URL', 'https://web-production-5a733.up.railway.app')
url = URI(origin)
abort 'SQUAWK_APP_URL must be an HTTPS origin' unless url.scheme == 'https' && url.port == 443 && url.path.empty? && url.query.nil? && url.fragment.nil? && url.userinfo.nil?

project_path = 'ios/App/App.xcodeproj'
abort 'Run Capacitor iOS generation first' unless File.directory?(project_path)
project = Xcodeproj::Project.open(project_path)
target = project.targets.find { |t| t.name == 'App' } or abort 'App target missing'
group = project.main_group.find_subpath('App', false) or abort 'App group missing'
destination = 'ios/App/App/StoreKit'
FileUtils.mkdir_p(destination)
%w[SquawkStoreKitPlugin.swift SquawkBridgeViewController.swift].each do |name|
  source = File.read("native-storekit/#{name}")
    .gsub('https://web-production-5a733.up.railway.app', origin)
    .gsub('web-production-5a733.up.railway.app', url.host)
  File.write("#{destination}/#{name}", source)
  reference = group.files.find { |f| f.path == "StoreKit/#{name}" } || group.new_file("StoreKit/#{name}")
  target.source_build_phase.add_file_reference(reference, true)
end
target.build_configurations.each do |config|
  config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.0'
  config.build_settings['SWIFT_VERSION'] = '5.0'
end
project.save
storyboard = 'ios/App/App/Base.lproj/Main.storyboard'
source = File.read(storyboard)
unless source.include?('customClass="SquawkBridgeViewController"')
  abort 'CAPBridgeViewController not found in storyboard' unless source.include?('customClass="CAPBridgeViewController"')
  source = source.gsub(/<viewController\b[^>]*customClass="CAPBridgeViewController"[^>]*>/) do |tag|
    tag.gsub(/ customModule="[^"]*"/, '').gsub(/ customModuleProvider="[^"]*"/, '')
       .sub('customClass="CAPBridgeViewController"', 'customClass="SquawkBridgeViewController" customModule="App" customModuleProvider="target"')
  end
  File.write(storyboard, source)
end
puts 'StoreKit sources registered in generated App target'
