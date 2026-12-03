'use client';

import {useState, type FormEvent} from 'react';
import {PublicPage} from '../../components/PublicElements';
export default function Contact(){
  const [feedback,setFeedback]=useState('');
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const data=new FormData(form);
    if(!String(data.get('name')).trim() || String(data.get('message')).trim().length<10){setFeedback('Enter your name and a message of at least 10 characters.');return;}
    setFeedback('Demo inquiry submitted. Delivery to a support team is simulated.');
    form.reset();
  }
  return <PublicPage title="Contact Rido." intro="Use this demo contact form for booking, driver account or platform questions."><form className="rd-form rd-narrow" onChange={()=>setFeedback('')} onSubmit={submit}><label className="rd-field">Your name<input required name="name" autoComplete="name" maxLength={100}/></label><label className="rd-field">Email address<input required type="email" name="email" autoComplete="email" maxLength={254}/></label><label className="rd-field">Message<textarea required minLength={10} maxLength={3000} rows={5} name="message"/></label><button className="rd-button" type="submit">Submit demo inquiry</button><p role="status">{feedback}</p></form></PublicPage>;
}
