(() => {
  'use strict';

  const formName = 'OUTREACH Pre-Checklist and Agreement';
  function title({ host_church_name, city, state_province }) {
    const place = [city, state_province?.trim()].filter(Boolean).join(', ');
    return `${formName} - Host Church: ${host_church_name}, ${place}`;
  }
  const publicPath = slug => `/outreach-prechecklist.html?campaign=${encodeURIComponent(slug)}`;
  const field = (key, label) => ({ key, label });

  function content({ coordinator_name, coordinator_email }) {
    const coordinator = `${coordinator_name}, ${coordinator_email}`;
    return {
      intro: 'This form is to show you the supplies that you will need to provide and then a Joint Supply List with items that Champion Life can provide. This will help keep us all on the same page and make the day run smoothly!',
      responsibilities: {
        legend: 'Host Church Responsibility:',
        options: [
          field('candy', 'Provide candy to toss to kids. (Can be in small bags. Suggest no lollipops with sticks.)'),
          field('ice', "8 Bags of ice. (This will go in coolers and igloo's)"),
          field('water_cups', 'Cups for water. (These cups will be placed at water stations)'),
          field('igloo_water', 'Water to fill up each igloo.'),
          field('social_promotion', "It is the host church's responsibility to promote the event on social media, such as Facebook and Instagram."),
          field('school_flyers', 'It is your responsibility to get flyers into your local schools, if applicable. (May need to contact the school office.)'),
          field('event_flyers', 'It is your responsibility to promote and hand out flyers in the area on the day of the event. (They are provided by Champion Life.)'),
          field('design_notice', 'If you need assistance with graphic design for flyers let us know 1 month prior to the event.'),
          field('design_yes', 'Yes, we need assistance with flyer design.'),
          field('design_no', 'No, we do not need assistance with flyer design.'),
          field('church_information', 'Business cards or church information. (These will be handed out at the registration table.)'),
          field('food', 'Food and all food supplies. (If you decided to serve food, please let us know.)'),
          field('send_location', `You will send park or land location to ${coordinator} so she can get a permit and fill out other necessary paperwork.`),
          field('permits', 'It is your responsibility to obtain any required permits. (Keep in mind we will be pulling a stage onto the premises.)'),
          field('inflatables_insurance', `Check to see if the designated area requires insurance for inflatables. Please contact ${coordinator} for insurance information.`)
        ]
      },
      workers: {
        legend: 'Workers Needed:',
        instructions: '(Please type in the number of people needed from Champion Life for each area. The number listed is how many we are hoping that the host church will be able to provide. We can not guarantee these numbers, but we will try our best to get as many as possible.)',
        fields: [
          field('registration', '10 Registration table workers'),
          field('bike_distribution', '1 Bike Distribution worker'),
          field('temporary_tattoos_face_painting', '4 Temp Tattoo/Face Painters'),
          field('medical', '2 Medical Helpers (Someone CPR and First-Aid certified.)'),
          field('inflatables', '10 Inflatable Workers (Safety & Security of children on inflatables.)'),
          field('water_stations', '2 Water Station Workers (Monitor and refill as needed.)'),
          field('setup', '6-8 Men (Assist with setup of inflatables and/or the stage.)'),
          field('altar_care', '2-4 Altar Care Workers')
        ],
        note: '*On the day of the event we will split into groups with the Team Leads we bring, and they will go over the job descriptions with the volunteers.'
      },
      demographics: {
        legend: 'Please let us know about your demographics so that we can have the proper number of translators and Spanish Bibles if needed.',
        options: [
          field('spanish_population_yes', 'Yes, we have a Spanish speaking population.'),
          field('spanish_population_no', 'No, we do not have a Spanish speaking population.'),
          field('spanish_materials_yes', 'Yes, we need Spanish Bibles and materials.'),
          field('spanish_materials_no', 'No, we do not need Spanish Bibles or materials.'),
          field('spanish_translators_yes', 'Yes, we have Spanish speaking translators to assist with the message.'),
          field('spanish_translators_no', 'No, we do not have Translators but need them.')
        ]
      },
      supplies: {
        legend: 'Joint Supply List',
        instructions: 'This is a of the supplies needed for every area. Please type the amount you can provide, Champion Life will then provide the remaining amount. Example: if you have 3 six-foot tables, then we will bring the other 3 or if you have 1 igloo, then we will bring the other 4. (Please do not go buy any of these items.)',
        subheading: 'Host Church / Champion Life',
        fields: [
          field('tables_8ft', '8ft Tables x4'),
          field('tables_6ft', '6ft Table x10'),
          field('tables_4ft', '4ft Tables x2'),
          field('igloos', 'Igloo x5'),
          field('coolers', 'Coolers x6'),
          field('bibles', 'Bibles x140'),
          field('folding_chairs', 'Chairs (Metal Folding) x30'),
          field('bottled_water', 'Bottled Water (24 pk) x4'),
          field('trash_cans', 'Large Trash Cans x5'),
          field('tents', '10by10 EZ up tents x7')
        ]
      }
    };
  }

  window.OutreachPrechecklist = { title, content, publicPath };
})();
