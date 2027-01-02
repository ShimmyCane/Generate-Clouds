# Generate Clouds: what the page does, written as examples.
#
# Change this file together with the page. It is also the brief for any rebuild: a new version passes when
# these scenarios hold, and a rebuild does not get to edit them to suit itself (research/gherkin-rebuild/01).
#
# Tags
#   @seen      run in a headless browser and seen to hold (software graphics, made-up weather replies)
#   @code      read from the code, not run for this document
#   @by-eye    only a person looking can judge it
#   @device    needs a real phone or computer
#   @not-yet   wanted, and not true today

Feature: Generate Clouds
  Pick a place and a moment. The page reads the weather there and draws the sky.
  It never passes off a made-up sky as the real one.

  Background:
    Given the page is open in a browser that can draw with WebGL

  # ------------------------------------------------------------------ opening
  Rule: Opening is immediate and asks nothing of anyone

    @seen
    Scenario: A first visit
      Given nothing is saved on the device
      Then the page opens on a surprise: a well-known city and a sky from the Cloud atlas
      And a card names the place and the scene, with "made-up weather"
      And the weather label says "Atlas sample"
      And no request has gone to the weather service

    @seen
    Scenario: Each open is a new surprise
      When I open the page several times
      Then each open shows another place or another scene
      And most are sunrises, sunsets or storms
      And the same scene is not shown again within eight opens

    @code
    Scenario: A surprise with real weather
      Given the saved list of skies right now is less than 90 minutes old
      And it has a city with a storm in daylight
      When the page opens
      Then about one open in four goes to such a city, labelled by where its numbers came from

    @code
    Scenario: A scene that cannot happen there today
      Given a sunset scene and a city in the polar night
      Then that city is not chosen for it

    @seen
    Scenario: Another surprise
      When I press "🎲 Surprise me"
      Then another place and sky are shown

    @seen
    Scenario: Live weather arrives once the page is left alone
      When the first picture is finished and nobody touches the page for a few seconds
      Then the weather is requested
      And the weather label says "Live data"

    @seen
    Scenario: Coming back
      Given ⚙️ "When the page opens" is "The last place"
      And I last looked at another place
      When I reload the page
      Then that place is shown again

    @code @by-eye
    Scenario: The way in
      Then the place name shows first, then the sun
      And the clouds slide in from upwind over about six seconds
      And rain, snow, fog and other effects dissolve in after them

    @code
    Scenario: Reduced motion
      Given the device asks for reduced motion
      Then the clouds do not slide in

    @code
    Scenario: Touching the page skips the way in
      When I touch the picture while the clouds are still arriving
      Then the finished sky is shown at once

  # ------------------------------------------------------------------ data
  Rule: The page says where its numbers came from

    @code
    Scenario Outline: The weather label
      Given the sky on screen comes from <source>
      Then the weather label says "<label>"

      Examples:
        | source                         | label          |
        | a reply from Open-Meteo        | Live data      |
        | a copy saved on this device    | Saved copy     |
        | the cloud cover of a near city | Nearby weather |
        | a Cloud atlas sample           | Atlas sample   |
        | nothing at all                 | No weather yet |

    @seen
    Scenario: A refused request keeps the sky and says why
      Given the weather service refuses with its daily limit
      When I press "Now"
      Then a sky stays on screen
      And the weather label shows that there is no forecast
      And its tooltip gives the reason

    @code
    Scenario: A failure never wipes real weather
      Given the sky on screen has weather in it
      When a later request fails
      Then the sky is not replaced by an empty one

    @seen
    Scenario: What is sent
      Then every weather request carries only a latitude, a longitude, dates and the names of the values wanted

    @seen
    Scenario: Too far ahead
      When I ask for a moment more than 15 days ahead
      Then I am told forecasts reach about 15 days

    @code
    Scenario: Long ago
      When I ask for a date more than 85 days back
      Then the long-term archive is used
      And a note says what the archive does not have

  # ------------------------------------------------------------------ place and time
  Rule: A sky chosen by hand is fetched at once

    @seen
    Scenario: Search for a place
      When I search for a city by name
      And I tap a result
      Then its weather is requested straight away
      And the place name changes to it

    @seen
    Scenario: A latitude that cannot be
      When I enter latitude 123 and press "Go"
      Then I am told latitude runs from −90 to 90

    @code @device
    Scenario: Use where I am
      When I press "Use where I am" and allow it
      Then the sky is drawn for my position, named "Where I am"
      But if I refuse, I am told to search or type a position instead

    @code
    Scenario Outline: Moments of the day, on the place's own clock
      When I press "<chip>"
      Then the sky is drawn at <moment> of the chosen date there

      Examples:
        | chip        | moment          |
        | Now         | the present     |
        | Sunrise     | sunrise         |
        | Noon        | solar noon      |
        | Golden hour | the golden hour |
        | Sunset      | sunset          |
        | Dusk        | dusk            |

    @code
    Scenario: Where the sun never gets there
      Given a day and latitude on which the sun does not reach the point asked for
      Then I am told so, and the sky does not change

    @code
    Scenario: Skies right now
      Then cities are listed in groups by what their sky is doing
      And tapping one draws its sky for now

  # ------------------------------------------------------------------ map
  Rule: The map picks the exact spot

    @code
    Scenario: A pin
      When I tap the map
      Then a pin appears with its coordinates
      And "Generate the sky at the pin" draws that spot

    @seen
    Scenario: Keeping and removing a spot
      When I name the spot and press "Keep"
      Then it is listed, with the way I was looking
      And I can remove it again

    @code
    Scenario: Facing the sea or the hills
      Given the ground data shows water or higher ground nearby
      Then a chip turns the view toward it

  # ------------------------------------------------------------------ time
  Rule: Time can be run, scrubbed or left to itself

    @seen
    Scenario: Play, pause, restart
      When I press play
      Then the clock advances
      And "Restart" returns it to the beginning

    @seen
    Scenario: Scrubbing pauses
      When I drag the time slider while it plays
      Then playing stops at that moment

    @code
    Scenario Outline: How much sky, how fast
      Given "Sky covered" is <covered> and "Playback takes" is <takes>
      Then the speed label reads <speed>

      Examples:
        | covered | takes | speed             |
        | 1 min   | 1 min | 1× · real time    |
        | 2 h     | 2 min | 60× faster        |
        | 15 s    | 1 min | 4.0 times slower  |

    @code
    Scenario: Left alone
      Given "When a sky is left alone" is "Move after 30 s"
      When nobody touches the page for 30 seconds after the picture settles
      Then the sky moves on at real speed

  # ------------------------------------------------------------------ looking around
  Rule: The controls fit the height you are at

    @seen
    Scenario Outline: Modes by height
      When the camera is <where>
      Then the bar offers <modes>

      Examples:
        | where           | modes                                  |
        | on the ground   | Look and Walk                          |
        | in the air      | Look and Orbit a cloud                 |
        | 40 km up or more | Look, Pan and Clouds, with Pan chosen |

    @not-yet
    Scenario: Every button in the bar can be reached
      Given a window between 701 and about 940 points wide
      When the camera is 40 km up or more
      Then no button in the bar is cut off or hidden under ⚙️

    @seen
    Scenario: Zoom has limits
      When I scroll to zoom as far as I can both ways
      Then the field of view stays between 2 and 110 degrees

    @code @device
    Scenario: Touch
      Then one finger does what the chosen mode says
      And two fingers look around
      And pinching zooms

    @code
    Scenario: Orbiting a cloud
      Given I chose "Orbit a cloud" in the air
      When I tap a cloud
      Then the camera circles it
      And a card gives its type, base, top and distance

    @code
    Scenario: Feet stay on the ground
      When I walk across a slope or to the water
      Then the camera follows the ground and never goes under it or the waves

    @seen
    Scenario: Panning moves the place
      Given the camera is high above the Earth
      When I drag and let go
      Then another place is chosen from where I dragged to
      And its own weather is fetched when the page is left alone

    @code
    Scenario: The view lands where it was shown
      Given the camera is at Earth height over Tokyo
      When I drag diagonally and let go
      Then the place under the centre is the one that was there while dragging

    @code
    Scenario: A longitude stays on the globe
      When I drag over a pole and on to the side
      Then the place's longitude is between -180 and 180

  # ------------------------------------------------------------------ the whole Earth
  Rule: From far enough up, the Earth is one ball under made-up weather patterns

    @seen
    Scenario: The Earth button
      When I press "Earth"
      Then the camera rises to 9,000 km
      And it looks straight down with north at the top
      And "Pan" is chosen

    @seen
    Scenario: The top of the height slider
      When I drag the height slider to the end
      Then the camera is 12,000 km up, looking straight down with north at the top

    @seen
    Scenario: Coming down keeps the heading
      Given I looked one way and then went to Earth
      When I press "Ground"
      Then I face the same way as before

    @code
    Scenario: Coming down keeps the tilt
      Given I looked up by 20 degrees and then went to Earth
      When I come down again
      Then I look up by 20 degrees

    @seen
    Scenario: No black screen on the way up
      Given I am looking level
      When I drag the height slider to any height
      Then the Earth or the sky fills a fair part of the picture

    @seen
    Scenario: The patterns are called made-up
      When the camera is at Earth height with weather on screen
      Then the line at the top says the weather patterns are made-up

    @code
    Scenario: Called made-up wherever they show
      Given the camera is at a height where the patterns change the picture at all
      Then the line at the top says they are made-up

    @code
    Scenario: The patterns agree with the place
      Given the data reports 0% cloud at the place
      When I look straight down on it from 14 km
      Then the pattern puts no cloud there

    @seen
    Scenario: Clouds off at Earth
      When I press the "Clouds" button to turn clouds off
      Then no cloud is drawn on the Earth

    @code
    Scenario: Cover set by hand at Earth
      Given I set low, middle and high cloud to 0% in Adjust
      Then the Earth view shows no cloud

    @code
    Scenario: Day and night while panning
      When I drag the Earth round to its night side
      Then it darkens as it turns, not only after I let go

    @by-eye
    Scenario: Weather seen from space
      Then the patterns read as storms and cloud bands, not as repeated blobs

  # ------------------------------------------------------------------ the screen
  Rule: The picture gets the screen

    @seen
    Scenario: Panels on a wide screen
      Then Map, Place and time, and How to read this sky are open
      And the other panels are closed

    @seen
    Scenario: Panels step aside
      When the pointer is off the panels for 10 seconds
      Then the panels and the bottom bar hide
      And the ☰ button brings both back

    @seen
    Scenario: Controls fade when left alone
      When nothing is touched for 10 seconds
      Then the title, the compass line, the bar and ⚙️ fade out
      And the next touch brings them back without pressing any of them
      But they stay while ⚙️ is open or a picture is being saved

    @code @device
    Scenario: Small screens
      Given the screen is narrower than 700 points
      Then the panels start closed

    @seen
    Scenario: Hiding the compass line and the bottom bar
      When I hide them in ⚙️
      Then they are gone, and ⚙️ stays

    @seen
    Scenario: Default settings
      Then quality is Medium, the time lapse covers 1 min in 1 min, the sky moves when left alone
      And sound, shake, compass line, bottom bar and clouds are on, constellations are off

  # ------------------------------------------------------------------ learning
  Rule: The sky explains itself

    @seen
    Scenario: How to read this sky
      Then each cloud layer is described with how much, how high and why
      And the panel ends with "What this is not"

    @seen
    Scenario: A Cloud atlas sample
      When I choose a sample in the Cloud atlas
      Then the weather label says "Atlas sample"
      And a note says the weather is made up

    @code
    Scenario: A link to a sample
      When I open the page with "#atlas=cumulonimbus" on the address
      Then that sample is shown

  # ------------------------------------------------------------------ adding weather
  Rule: Anything added by hand is labelled

    @seen
    Scenario: Changing a value
      When I move a slider in Adjust
      Then the value is marked ✎
      And "Back to the data" removes the mark

    @seen
    Scenario: A tornado
      When I press "Tornado" in the Weather maker
      Then it is placed ahead of the view
      And it is labelled made-up
      And "Clear it" removes it

    @seen
    Scenario Outline: Clouds of one shape
      When I press "<chip>" in the Weather maker
      Then that cloud is placed ahead of the view
      And the reading says "Made-up: <name>"

      Examples:
        | chip         | name                       |
        | Coastal wave | Coastal wave cloud         |
        | Roll cloud   | Roll cloud                 |
        | Shelf cloud  | Shelf cloud                |
        | Asperitas    | Asperitas                  |
        | Mammatus     | Mammatus                   |
        | Lenticulars  | Stacked lenticulars        |
        | Billows      | Billows (Kelvin-Helmholtz) |

    @seen
    Scenario: Sample skies with a shaped cloud
      When I choose a coastal wave, roll, shelf, asperitas, mammatus, lenticular or billows sample in the Cloud atlas
      Then that cloud is drawn and the reading says it is made-up

    @seen
    Scenario: The coastal wave cloud arrives by itself
      Given it is evening with the sun low, the sea is within 15 km
      And humidity is 72% or more, air and dew point are 7 degrees apart or less, the wind is 4.5 m/s or less
      And the data reports 35% low cloud or more, no rain and little storm energy
      And no low cloud, rain or funnel was set by hand, and "No special cloud" was not pressed
      Then a coastal wave cloud is drawn from the side the sea is on
      And the reading says it is drawn by a rule, not observed

    @code
    Scenario: A wave that arrives during the time lapse is named
      Given the time lapse starts before evening and every other condition is met
      When it reaches the hour at which the wave cloud is drawn
      Then the reading says it is drawn by a rule, not observed

    @code
    Scenario: The rule follows values set by hand
      Given the coastal wave cloud is drawn by the rule
      When I set the wind to 20 m/s in Adjust
      Then the wave cloud goes away

    @code
    Scenario: A tapped shaped cloud is named for its shape
      Given a roll cloud was placed by hand
      When I tap it while orbiting
      Then the card calls it a roll cloud and says it is made-up

    @code
    Scenario: The maker's note goes with its cloud
      Given I placed a roll cloud
      When a new sky is generated without it
      Then the Weather maker no longer says it is ahead

    @seen
    Scenario: Turning it off
      When I press "No special cloud"
      Then no shaped cloud is drawn, by hand or by rule

  # ------------------------------------------------------------------ saving
  Rule: What you see can be taken away

    @code
    Scenario Outline: Pictures and video
      When I press "<button>"
      Then <file> is saved, named after the place and moment

      Examples:
        | button                 | file                               |
        | Save this view         | a PNG of the view, up to 4K        |
        | Save 360° panorama     | a 2:1 PNG with north in the middle |
        | Save time lapse        | a WebM video                       |

    @code @device
    Scenario: A browser that cannot make video
      Then I am told which browsers can

  # ------------------------------------------------------------------ notes
  Rule: Notes stay on the device unless the owner signs in

    @seen
    Scenario: A note, done and reopened
      When I save a note
      Then it keeps the place and moment it was about
      And marking it done puts "Done- " in front
      And reopening takes that away

    @code
    Scenario: The studio database
      Then only the owner account can sign in and sync
      And only notes are sent, never pictures or the password

  # ------------------------------------------------------------------ faults
  Rule: When something is wrong, say so

    @code
    Scenario: No WebGL
      Given the device cannot start the 3-D view
      Then a message says so and suggests another browser

    @code
    Scenario: The graphics card gives up
      Then a message asks me to reload

    @seen
    Scenario: Show errors
      When I tick "Show errors"
      Then recent problems are listed

  # ------------------------------------------------------------------ night sky
  Rule: A second page shows the night sky

    @seen
    Scenario: Getting there
      Then ⚙️ has a link to the night sky page

    @seen
    Scenario: Hide everything
      When I press the eye button above ⚙️
      Then the controls and read-outs go, leaving that button
      And the constellation lines and names stay as I had set them
      And tapping the sky names nothing
      And pressing the button again brings everything back

    @seen
    Scenario: The night sky's controls fade too
      When nothing is touched for 10 seconds
      Then the controls and the eye button fade out
      And the next touch brings them back without pressing any of them

    @code
    Scenario: The start box
      When I open the night sky page
      Then I can choose "Point my phone" or "Just look around"

    @code
    Scenario: Finding something
      When I search for a planet, star, constellation or Messier object
      And I tap it
      Then the view turns to it, or an arrow leads there while pointing

    @code
    Scenario: Below the horizon
      When I look for something that has set
      Then I am told when it rises
      And I can choose to see through the ground

    @code
    Scenario: Looking down
      Then a map of the chosen place is underfoot, with the OpenStreetMap credit
      But if the place is not where I am, a note says so and offers to use my location

    @code @device
    Scenario: Pointing the phone
      When I allow motion sensors and hold the phone to the sky
      Then the picture shows what lies that way
      And dragging sideways lines it up if the compass is off

  # ------------------------------------------------------------------ the look
  Rule: Scattered clouds look like clouds

    @by-eye
    Scenario: Level bases
      Given a fair-weather cumulus sky
      Then the clouds' undersides are flat and at one height

    @by-eye
    Scenario: Heaped tops
      Then the larger heaps have rounded turrets above and no overhanging hooks

    @by-eye
    Scenario: No leftovers
      Then there are no faint hair-like wisps or see-through ghosts beside the clouds

    @by-eye
    Scenario: Lit like the others
      Then no cloud is a dark saucer while its neighbours are white

    @code
    Scenario: The cover matches the data
      Given the data reports 38% low cloud as cumulus
      Then heaps stand under close to 38% of the sky, seen from straight below

    @seen
    Scenario: No low cloud means none
      Given the data reports 0% low cloud
      Then no heaps are drawn over the land around the place

    @by-eye @not-yet
    Scenario: Close up
      When I look up at a cloud overhead
      Then its edge is as crisp and lumpy as in a photograph

    @by-eye @not-yet
    Scenario: The distance
      Then the far field does not look like one small puff repeated

    @device @not-yet
    Scenario: Speed on a phone
      Then the sharp picture is finished within a few seconds of resting

  # ------------------------------------------------------------------ crashes
  Rule: A crash leads to lighter drawing, not to another crash

    @seen
    Scenario: After a crash
      Given the page stopped without being closed
      When it opens again
      Then it draws lighter
      And ⚙️ says how often it stopped and what it was doing

    @code @device
    Scenario: The 3-D view is taken away
      When the graphics card drops the picture
      Then the page starts again by itself, at most once a minute

    @code @device
    Scenario: A tablet at rest
      Given the sky is moving on its own on a tablet or phone
      Then the sharp picture is redrawn no more than every 10 seconds

    @device @not-yet
    Scenario: No crashes
      Then the app runs for half an hour on an iPad without stopping

