# See the Mountains

**Live:** https://see-the-mountains-school.vercel.app

A smog forecast laid over a school timetable. In Almaty, Kazakhstan, people judge the air by whether they can see the mountains. This tool draws that view across the school day, with the ridge fading in each lesson's PM2.5 forecast, and works out which classes should swap their outdoor lesson to breathe in less of it.

- Works for any town, with a live 5-day hourly forecast.
- Estimates each class's dose from PM2.5, age, effort and minutes outside.
- Finds the lowest total dose for the whole timetable, respecting yard space and lessons that can't move.
- Adjusts to a reading from a nearby sensor.
- Writes the notice in English, Russian and Kazakh.

## Run it

No build step, no dependencies, no API key.

    python3 -m http.server 8000     # then open http://localhost:8000
    node --test                     # logic tests (Node 20+)

`air.js` is the model and the solver (Hungarian method, checked against brute force on 300 random timetables). `scene.js` draws the view: a height map for the ridge, and every layer faded by its distance. `app.js` is the interface.

## Limits

- The forecast covers a wide area and can miss smog trapped in a valley, which is why the sensor correction exists.
- Air quality categories are defined for 24-hour averages. Here they are applied to single lessons as a guide.
- The view assumes dry air. Fog hides mountains too.
- No school has tested it yet.

## Data and sources

- Open-Meteo Air Quality and Geocoding APIs (CC BY 4.0), with data from the Copernicus Atmosphere Monitoring Service and GeoNames
- US EPA and CDC, *Air Quality and Outdoor Activity Guidance for Schools* (2014); US EPA PM2.5 breakpoints (2024)
- US EPA, *Exposure Factors Handbook* (2011), table 6-2: breathing rates
- *PLoS ONE* (2023), PMC10159184: indoor PM2.5 in Almaty
- Typeface: Golos Text (SIL Open Font License)

## AI use

The concept, code and text were created with Anthropic's Claude.
