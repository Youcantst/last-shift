import {mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {revivalGames} from './public/revival-games.mjs';

export function revivalSurvey(){
  const file=resolve(process.env.REVIVAL_SURVEY_FILE||'data/revival-survey.json');
  let answers=[];
  try{answers=JSON.parse(readFileSync(file,'utf8'));}
  catch(error){if(error.code!=='ENOENT')throw error;}
  return {
    submit(player,request){
      const {game,stars}=request;
      if(typeof game!=='string'||!Object.hasOwn(revivalGames,game)||!Number.isInteger(stars)||stars<1||stars>5){
        return '作品と★1〜5を選んでください';
      }
      const answer={game,player:player.name,stars,sentAt:Date.now()};
      answers.push(answer);
      try{
        mkdirSync(dirname(file),{recursive:true});
        writeFileSync(file+'.tmp',JSON.stringify(answers));
        renameSync(file+'.tmp',file);
      }catch(error){
        answers.pop();
        console.error('Revival survey could not be saved:',error.message);
        return '回答を保存できませんでした';
      }
      return null;
    },
    list(){return [...answers].reverse();},
  };
}
