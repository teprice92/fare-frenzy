// Name, tier, pickup, stunt, collision, delivery, timeout.
export const passengers = [
  ['Pip','red','{place}! My dough is rising!','Look at that lift!','There goes the starter.','Right on the crust!','It’s a brick by now.'],
  ['Mina','orange','Rehearsal at {place}. Go!','What a crescendo!','You’re a beat behind.','Take a bow.','They cut my solo.'],
  ['Sol','yellow','Sunset shoot at {place}.','Hold that angle!','My lens!','Got the golden light.','Lost the light.'],
  ['Kit','light-green','Race me to {place}.','New personal best!','Stay in your lane!','Photo finish!','I’ll run it.'],
  ['Vera','green','{place}. Wake me when we arrive.','I’m awake!','Mind my tea!','Lovely little nap.','I slept through my meeting.'],
  ['Otto','red','{place}, before the tide turns!','We have liftoff, skipper!','Hull breach!','Safe in port.','Abandon ship!'],
  ['Bea','orange','My bees need me at {place}.','What a buzz!','Easy on the hive!','Sweet as honey.','They swarmed.'],
  ['Dex','yellow','Live from {place} in three…','Keep rolling!','Cut!','That’s a wrap.','We’re off the air.'],
  ['Luz','light-green','Opening night at {place}!','Encore!','That was my good ankle!','I hear applause.','Curtain’s down.'],
  ['Ash','green','Storm front over {place}. Chase it!','Pure lightning!','That sounded like thunder.','Eye of the storm!','Clear skies. Figures.'],
  ['Fern','red','Plant swap at {place}!','My fern can fly!','Dirt everywhere!','Time to put down roots.','All the cuttings are gone.'],
  ['Jax','orange','{place}. I’ve got the drumsticks.','Double time!','That’s my snare!','Perfect tempo.','Band found a new drummer.'],
  ['Noor','yellow','Chess finals at {place}.','Bold move!','That cost us a rook.','Checkmate.','Flag fell.'],
  ['Tess','light-green','Take this cake to {place}!','Three tiers airborne!','Mind the frosting!','Still standing!','They served fruit.'],
  ['Rio','green','Surf contest at {place}!','Big air!','Wipeout!','Caught the last heat!','Tide’s out.']
].map(([name, tier, pickup, stunt, collision, delivery, timeout]) => ({
  id: name.toLowerCase(), name, tier, lines: { pickup, stunt, collision, delivery, timeout }
}))
